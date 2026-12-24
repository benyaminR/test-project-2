import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  type EntryUnit,
  type Food,
  type Meal,
  type Serving,
  type Units,
  mealSchema,
  convertOuncesToGrams,
  scaleNutrients,
} from "@plate/shared";
import { formatAmount, formatGrams, formatKcal, formatOunces, formatFoodWeight } from "./food-amounts";
import { formatWholeNumber } from "./measurements";
import { Segmented } from "./form-ui";
import { mealLabels } from "./meals";
import { cardShadow, colors } from "./theme";

// What the amount field counts: a weight (grams, or ounces in imperial units) or servings.
export type AmountKind = "weight" | "serving";

// An amount as it is being typed, and what it comes to.
export interface EntryAmount {
  kind: AmountKind;
  text: string;
  setText: (text: string) => void;
  // Switches what the field counts, keeping the same amount of food.
  setKind: (kind: AmountKind) => void;
  // The grams typed, or null while the field holds no amount above 0.
  grams: number | null;
  // The amount as the backend takes it; ounces are sent as grams.
  entered: { unit: EntryUnit; quantity: number } | null;
  // What − and + change the amount by: one serving, 10 g or 1 oz.
  step: number;
  // Adds `steps` steps (−1 for one less); the amount never goes to 0 or below.
  changeBySteps: (steps: number) => void;
  // False when one step less would leave no amount.
  canStepDown: boolean;
}

// What − and + change an amount counted as `kind` by.
function getAmountStep(kind: AmountKind, units: Units): number {
  if (kind === "serving") return 1;
  return units === "imperial" ? 1 : 10;
}

function parseAmount(text: string): number | null {
  const amount = Number(text.trim().replace(",", "."));
  return text.trim() === "" || !Number.isFinite(amount) || amount <= 0 ? null : amount;
}

// The field's text for `grams` of a food, counted as `kind`.
function formatAmountText(grams: number, kind: AmountKind, serving: Serving | null, units: Units): string {
  if (kind === "serving" && serving !== null) return String(Math.round((grams / serving.grams) * 100) / 100);
  return units === "imperial" ? formatOunces(grams) : formatGrams(grams);
}

export function useEntryAmount({
  serving,
  units,
  start,
}: {
  serving: Serving | null;
  units: Units;
  start: { kind: AmountKind; text: string };
}): EntryAmount {
  const [kind, setKindState] = useState<AmountKind>(start.kind);
  const [text, setText] = useState(start.text);
  const typed = parseAmount(text);

  function convertToGrams(amount: number, as: AmountKind): number {
    if (as === "serving" && serving !== null) return amount * serving.grams;
    return units === "imperial" ? convertOuncesToGrams(amount) : amount;
  }

  const grams = typed === null ? null : convertToGrams(typed, kind);
  const entered =
    typed === null || grams === null
      ? null
      : kind === "serving"
        ? { unit: "servings" as const, quantity: typed }
        : { unit: "grams" as const, quantity: grams };

  function setKind(next: AmountKind) {
    if (next === kind) return;
    if (grams !== null) setText(formatAmountText(grams, next, serving, units));
    setKindState(next);
  }

  const step = getAmountStep(kind, units);

  function changeBySteps(steps: number) {
    const changed = Math.round(((typed ?? 0) + steps * step) * 100) / 100;
    if (changed > 0) setText(String(changed));
  }

  return { kind, text, setText, setKind, grams, entered, step, changeBySteps, canStepDown: typed !== null && typed > step };
}

// Where a new entry's amount starts: one serving, else 100 g (4 oz in imperial units).
export function getStartingAmount(food: Food, units: Units): { kind: AmountKind; text: string } {
  if (food.serving !== null) return { kind: "serving", text: "1" };
  return { kind: "weight", text: units === "imperial" ? "4" : "100" };
}

// The food's name, brand (with `note` after it), and the kcal of the amount with its weight.
export function FoodHero({
  food,
  kcal,
  grams,
  units,
  note,
}: {
  food: Food;
  kcal: number;
  grams: number | null;
  units: Units;
  note?: string;
}) {
  return (
    <View style={[styles.card, styles.hero]}>
      <View style={styles.heroText}>
        <Text style={styles.name} accessibilityRole="header">
          {food.name}
        </Text>
        {(food.brand !== null || note !== undefined) && (
          <Text style={styles.brand}>{[food.brand, note].filter((part) => part != null).join(" · ")}</Text>
        )}
        <View style={styles.sourceBadge}>
          <Ionicons name="checkmark" size={13} color={colors.accent} />
          <Text style={styles.sourceBadgeText}>USDA FoodData Central</Text>
        </View>
      </View>
      <View style={styles.kcal}>
        <Text style={styles.kcalNumber} accessibilityLabel="Calories">
          {formatKcal(kcal)}
        </Text>
        <Text style={styles.kcalUnit}>{grams === null ? "kcal" : `kcal · ${formatFoodWeight(grams, units)}`}</Text>
      </View>
    </View>
  );
}

// What the amount comes to in the other unit: "= 80 g" for servings, "= 2 servings" for a weight.
function getAmountEquivalent(amount: EntryAmount, serving: Serving | null, units: Units): string | null {
  if (amount.grams === null) return null;
  if (amount.kind === "serving") return `= ${formatFoodWeight(amount.grams, units)}`;
  if (serving === null) return null;
  const servings = formatGrams(amount.grams / serving.grams);
  return `= ${servings} ${servings === "1" ? "serving" : "servings"}`;
}

// The amount field, and the switch between a weight and the food's serving when it has one.
export function AmountCard({ amount, serving, units }: { amount: EntryAmount; serving: Serving | null; units: Units }) {
  const weightLabel = units === "imperial" ? "oz" : "g";
  const options: { value: AmountKind; label: string }[] = [{ value: "weight", label: weightLabel }];
  if (serving !== null) options.push({ value: "serving", label: "serving" });
  const unitName = amount.kind === "serving" ? "servings" : units === "imperial" ? "ounces" : "grams";
  const equivalent = getAmountEquivalent(amount, serving, units);

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>Amount</Text>
        <Segmented options={options} value={amount.kind} onChange={amount.setKind} style={styles.unitSwitch} />
      </View>
      <View style={styles.stepper}>
        <StepButton label="Less" icon="remove" onPress={() => amount.changeBySteps(-1)} isDisabled={!amount.canStepDown} />
        <TextInput
          accessibilityLabel="Amount"
          value={amount.text}
          onChangeText={amount.setText}
          keyboardType="decimal-pad"
          selectTextOnFocus
          style={styles.amountInput}
        />
        <StepButton label="More" icon="add" onPress={() => amount.changeBySteps(1)} />
      </View>
      <View style={styles.amountRow}>
        <Text style={styles.amountUnit}>{unitName}</Text>
        {equivalent !== null && <Text style={styles.amountEquivalent}>{equivalent}</Text>}
      </View>
      {serving !== null && (
        <Text style={styles.hint}>
          1 serving = {formatFoodWeight(serving.grams, units)} ({serving.label})
        </Text>
      )}
    </View>
  );
}

function StepButton({ label, icon, onPress, isDisabled = false }: { label: string; icon: "add" | "remove"; onPress: () => void; isDisabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [styles.stepButton, pressed && styles.pressed, isDisabled && styles.disabled]}
    >
      <Ionicons name={icon} size={24} color={colors.accent} />
    </Pressable>
  );
}

export function MealPicker({ meal, onChange }: { meal: Meal; onChange: (meal: Meal) => void }) {
  const options = mealSchema.options.map((value) => ({ value, label: mealLabels[value] }));
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>Meal</Text>
      </View>
      <Segmented options={options} value={meal} onChange={onChange} isBig />
    </View>
  );
}

// The protein, carbs and fat of `grams` of the food, with what amount they are for, or `basisLabel`.
export function MacrosCard({ food, amount, units, basisLabel }: { food: Food; amount: EntryAmount; units: Units; basisLabel?: string }) {
  const nutrients = scaleNutrients(food.nutrientsPerGram, amount.grams ?? 0);
  const amountLabel =
    amount.entered === null || amount.grams === null
      ? "Enter an amount"
      : (basisLabel ?? `Per ${formatAmount({ ...amount.entered, grams: amount.grams, serving: food.serving }, units)}`);
  const macros = [
    { label: "Protein", grams: nutrients.protein, color: colors.teal },
    { label: "Carbs", grams: nutrients.carbs, color: colors.amber },
    { label: "Fat", grams: nutrients.fat, color: colors.rose },
  ];
  const macroGrams = macros.reduce((total, macro) => total + macro.grams, 0);

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>Macros</Text>
        <Text style={styles.basis}>{amountLabel}</Text>
      </View>
      <View style={styles.macroBar}>
        {macroGrams > 0 &&
          macros.map((macro) => (
            <View key={macro.label} style={{ flex: macro.grams / macroGrams, backgroundColor: macro.color }} />
          ))}
      </View>
      <View style={styles.legend}>
        {macros.map((macro) => (
          <View key={macro.label} style={styles.legendItem}>
            <View style={styles.legendName}>
              <View style={[styles.legendSwatch, { backgroundColor: macro.color }]} />
              <Text style={styles.legendNameText}>{macro.label}</Text>
            </View>
            <Text style={styles.legendValue} accessibilityLabel={macro.label}>
              {formatGrams(macro.grams)}
              <Text style={styles.legendUnit}> g</Text>
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// The nutrition of the amount in one line: "Per 170 g: 90 kcal · protein 18 g · carbs 5 g · fat 0 g".
export function NutritionSummary({ food, grams, units }: { food: Food; grams: number | null; units: Units }) {
  if (grams === null) return null;
  const { calories, protein, carbs, fat } = scaleNutrients(food.nutrientsPerGram, grams);
  return (
    <Text style={styles.summary}>
      {`Per ${formatFoodWeight(grams, units)}: ${formatKcal(calories)} kcal · protein ${formatWholeNumber(protein)} g · carbs ${formatWholeNumber(carbs)} g · fat ${formatWholeNumber(fat)} g`}
    </Text>
  );
}

// The big button at the foot of the sheet, such as "Add to Lunch · 240 kcal".
export function SheetFootButton({ label, onPress, isDisabled }: { label: string; onPress: () => void; isDisabled: boolean }) {
  return (
    <View style={styles.foot}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled }}
        disabled={isDisabled}
        onPress={onPress}
        style={({ pressed }) => [styles.footButton, pressed && styles.pressed, isDisabled && styles.disabled]}
      >
        <Text style={styles.footButtonLabel}>{label}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    ...cardShadow,
  },
  hero: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 20,
    paddingHorizontal: 18,
  },
  heroText: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontSize: 22,
    fontWeight: "700",
    lineHeight: 26,
    letterSpacing: -0.2,
    color: colors.text,
  },
  brand: {
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: 4,
  },
  sourceBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    marginTop: 10,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: colors.accentSoft,
  },
  sourceBadgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.accent,
  },
  kcal: {
    alignItems: "flex-end",
  },
  kcalNumber: {
    fontSize: 44,
    fontWeight: "700",
    letterSpacing: -1,
    lineHeight: 46,
    color: colors.accent,
    fontVariant: ["tabular-nums"],
  },
  kcalUnit: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textSecondary,
    marginTop: 4,
  },
  cardHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
  },
  unitSwitch: {
    width: 150,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 4,
  },
  stepButton: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accentSoft,
  },
  amountRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 12,
  },
  amountInput: {
    flex: 1,
    minWidth: 0,
    height: 48,
    borderRadius: 16,
    textAlign: "center",
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.3,
    padding: 0,
    color: colors.text,
    backgroundColor: colors.fill,
    fontVariant: ["tabular-nums"],
  },
  amountUnit: {
    fontSize: 15,
    color: colors.textSecondary,
  },
  amountEquivalent: {
    fontSize: 15,
    color: colors.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  hint: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 6,
  },
  basis: {
    flexShrink: 1,
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: "right",
  },
  macroBar: {
    flexDirection: "row",
    gap: 2,
    height: 12,
    borderRadius: 6,
    overflow: "hidden",
    backgroundColor: colors.fill,
    marginTop: 4,
    marginBottom: 14,
  },
  legend: {
    flexDirection: "row",
    gap: 8,
  },
  legendItem: {
    flex: 1,
    gap: 2,
  },
  legendName: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendSwatch: {
    width: 9,
    height: 9,
    borderRadius: 3,
  },
  legendNameText: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.textSecondary,
  },
  legendValue: {
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  legendUnit: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.textSecondary,
  },
  summary: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
    marginHorizontal: 20,
    marginBottom: 12,
  },
  foot: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 34,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    backgroundColor: colors.background,
  },
  footButton: {
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
  },
  footButtonLabel: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.card,
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.4,
  },
});
