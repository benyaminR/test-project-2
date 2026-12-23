import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { type LogEntry, type LogEntryChange, type Meal, type Units, dayLogSchema, scaleNutrients } from "@plate/shared";
import { SheetButton, SheetHeader } from "../src/add-food-sheet";
import { ConfirmDialog } from "../src/confirm-dialog";
import { AmountCard, type AmountKind, FoodHero, MacrosCard, MealPicker, SheetFootButton, useEntryAmount } from "../src/entry-form";
import { formatGrams, formatKcal, formatOunces } from "../src/food-amounts";
import { mealLabels } from "../src/meals";
import { useProfile } from "../src/profile";
import { useSession } from "../src/session";
import { colors } from "../src/theme";

type EntryLoad = { status: "loading" } | { status: "loaded"; entry: LogEntry } | { status: "missing" } | { status: "failed" };

// An entry of the day's log, opened from Today: change its amount, unit or meal, or delete it.
export default function EditEntryScreen() {
  const router = useRouter();
  const { requestWithSession } = useSession();
  const { id, date } = useLocalSearchParams<{ id: string; date: string }>();
  const [load, setLoad] = useState<EntryLoad>({ status: "loading" });

  useEffect(() => {
    let isCurrent = true;
    requestWithSession(`/log?date=${encodeURIComponent(date)}`)
      .then((answer) => dayLogSchema.parse(answer))
      .then(
        (dayLog) => {
          if (!isCurrent) return;
          const entry = dayLog.meals.flatMap((meal) => meal.entries).find((each) => String(each.id) === id);
          setLoad(entry === undefined ? { status: "missing" } : { status: "loaded", entry });
        },
        () => isCurrent && setLoad({ status: "failed" }),
      );
    return () => {
      isCurrent = false;
    };
  }, [id, date, requestWithSession]);

  if (load.status !== "loaded") {
    return (
      <View style={styles.screen}>
        <SheetHeader title="Edit entry" left={<SheetButton label="Cancel" onPress={() => router.back()} />} />
        {load.status === "loading" && <ActivityIndicator style={styles.loading} color={colors.textSecondary} />}
        {load.status !== "loading" && (
          <Text style={styles.message} accessibilityRole="alert">
            {load.status === "missing" ? "This entry is no longer in your log." : "This entry couldn't be loaded."}
          </Text>
        )}
      </View>
    );
  }
  return <EntryEditor entry={load.entry} onDone={() => router.back()} />;
}

// Where the amount field starts: the entry's servings, or its weight in the user's units.
function getEntryStartingAmount(entry: LogEntry, units: Units): { kind: AmountKind; text: string } {
  if (entry.unit === "servings" && entry.food.serving !== null) return { kind: "serving", text: formatGrams(entry.quantity) };
  return { kind: "weight", text: units === "imperial" ? formatOunces(entry.grams) : formatGrams(entry.grams) };
}

function EntryEditor({ entry, onDone }: { entry: LogEntry; onDone: () => void }) {
  const { requestWithSession } = useSession();
  const { profileLoad } = useProfile();
  const units: Units = profileLoad.status === "loaded" ? profileLoad.profile.units : "metric";
  const [start] = useState(() => getEntryStartingAmount(entry, units));
  const amount = useEntryAmount({ serving: entry.food.serving, units, start });
  const [meal, setMeal] = useState<Meal>(entry.meal);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const kcal = scaleNutrients(entry.food.nutrientsPerGram, amount.grams ?? 0).kcal;
  // An amount left as shown is not sent, so a rounded amount in ounces never changes the grams kept.
  const isAmountChanged = amount.text !== start.text || amount.kind !== start.kind;

  async function send(request: () => Promise<unknown>, failureMessage: string) {
    setIsBusy(true);
    setError(null);
    try {
      await request();
      onDone();
    } catch {
      setError(failureMessage);
      setIsBusy(false);
      setIsConfirmingDelete(false);
    }
  }

  function save() {
    if (amount.entered === null) return;
    const body: LogEntryChange = isAmountChanged ? { meal, ...amount.entered } : { meal };
    return send(() => requestWithSession(`/log/entries/${entry.id}`, { method: "PATCH", body }), "The entry couldn't be saved. Try again.");
  }

  function deleteEntry() {
    return send(() => requestWithSession(`/log/entries/${entry.id}`, { method: "DELETE" }), "The entry couldn't be deleted. Try again.");
  }

  const isSavable = amount.entered !== null && !isBusy;

  return (
    <View style={styles.screen}>
      <SheetHeader
        title="Edit entry"
        left={<SheetButton label="Cancel" onPress={onDone} />}
        right={<SheetButton label="Save" onPress={save} isBold isDisabled={!isSavable} />}
      />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <FoodHero food={entry.food} kcal={kcal} note={entry.food.brand === null ? "No brand" : undefined} />
        <AmountCard amount={amount} serving={entry.food.serving} units={units} />
        <MealPicker meal={meal} onChange={setMeal} />
        <MacrosCard food={entry.food} amount={amount} units={units} />
        {error !== null && (
          <Text style={styles.error} accessibilityRole="alert">
            {error}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete entry"
          onPress={() => setIsConfirmingDelete(true)}
          style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}
        >
          <Ionicons name="trash-outline" size={20} color={colors.rose} />
          <Text style={styles.deleteLabel}>Delete entry</Text>
        </Pressable>
      </ScrollView>
      <SheetFootButton label={`Save changes · ${formatKcal(kcal)} kcal`} onPress={save} isDisabled={!isSavable} />
      {isConfirmingDelete && (
        <ConfirmDialog
          title="Delete entry?"
          message={`${entry.food.name} will be removed from ${mealLabels[entry.meal]}.`}
          confirmLabel="Delete"
          isBusy={isBusy}
          onCancel={() => setIsConfirmingDelete(false)}
          onConfirm={deleteEntry}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loading: {
    marginTop: 48,
  },
  message: {
    marginTop: 48,
    marginHorizontal: 32,
    fontSize: 15,
    textAlign: "center",
    color: colors.textSecondary,
  },
  body: {
    paddingTop: 4,
    paddingBottom: 24,
  },
  error: {
    fontSize: 13,
    color: colors.rose,
    marginHorizontal: 20,
    marginBottom: 8,
  },
  deleteButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 50,
    marginTop: 4,
    marginHorizontal: 16,
    borderRadius: 14,
    backgroundColor: colors.roseSoft,
  },
  deleteLabel: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.rose,
  },
  pressed: {
    opacity: 0.85,
  },
});
