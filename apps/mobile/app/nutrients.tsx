import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  type DailyValues,
  type Micronutrient,
  type Nutrients,
  getDailyValues,
  getLocalDate,
  logDateSchema,
  upperLimitNutrients,
} from "@plate/shared";
import { formatDayLabel } from "../src/dates";
import { useDayLog } from "../src/day-log";
import { Footnote } from "../src/form-ui";
import { useGoals } from "../src/goals";
import { LoadFailed, Loading } from "../src/load";
import { formatDecimal, formatWholeNumber } from "../src/measurements";
import { useProfile } from "../src/profile";
import { cardShadow, colors } from "../src/theme";

const nutrientDisplays: Record<Micronutrient, { label: string; unit: string }> = {
  fiber: { label: "Fiber", unit: "g" },
  sugar: { label: "Sugar", unit: "g" },
  saturatedFat: { label: "Saturated fat", unit: "g" },
  sodium: { label: "Sodium", unit: "mg" },
  potassium: { label: "Potassium", unit: "mg" },
  calcium: { label: "Calcium", unit: "mg" },
  iron: { label: "Iron", unit: "mg" },
  magnesium: { label: "Magnesium", unit: "mg" },
  zinc: { label: "Zinc", unit: "mg" },
  vitaminA: { label: "Vitamin A", unit: "µg" },
  vitaminC: { label: "Vitamin C", unit: "mg" },
  vitaminD: { label: "Vitamin D", unit: "µg" },
  vitaminE: { label: "Vitamin E", unit: "mg" },
  vitaminK: { label: "Vitamin K", unit: "µg" },
  vitaminB12: { label: "Vitamin B12", unit: "µg" },
  folate: { label: "Folate", unit: "µg DFE" },
};

// The nutrients to get enough of, in the order the screen shows them.
const intakeNutrients: Micronutrient[] = [
  "fiber",
  "potassium",
  "calcium",
  "iron",
  "magnesium",
  "zinc",
  "vitaminA",
  "vitaminC",
  "vitaminD",
  "vitaminE",
  "vitaminK",
  "vitaminB12",
  "folate",
];

// An amount as the screen shows it: one decimal under 10 (9.8, 2.4), else whole with separators (2,560).
function formatNutrientAmount(value: number): string {
  return value < 10 ? formatDecimal(value) : formatWholeNumber(value);
}

export default function NutrientsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string }>();
  const parsedDate = logDateSchema.safeParse(params.date);
  const date = parsedDate.success ? parsedDate.data : getLocalDate(new Date());
  const { load, reload } = useDayLog(date);
  const { profileLoad } = useProfile();
  // The calorie target in force, which the saturated fat limit is a share of.
  const { load: goalsLoad, reload: reloadGoals } = useGoals();
  const isFailed = load.status === "failed" || goalsLoad.status === "failed";

  const dailyValues =
    profileLoad.status === "loaded" && goalsLoad.status === "loaded"
      ? getDailyValues({ sex: profileLoad.profile.sex, age: profileLoad.profile.age, calorieTarget: goalsLoad.data.calories.value })
      : null;

  // Reads again only what could not be read.
  function tryAgain() {
    if (load.status === "failed") reload();
    if (goalsLoad.status === "failed") reloadGoals();
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={styles.navBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Today" onPress={() => router.back()} hitSlop={8} style={styles.navButton}>
          <Ionicons name="chevron-back" size={24} color={colors.accent} />
          <Text style={styles.navButtonLabel}>Today</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          Nutrients
        </Text>
        <Text style={styles.subtitle}>{formatDayLabel(date)} · eaten / daily value</Text>
        {isFailed && (
          <LoadFailed
            message={load.status === "failed" ? "Your log couldn't be loaded." : "Your daily goals couldn't be loaded."}
            onTryAgain={tryAgain}
          />
        )}
        {load.status === "loaded" && dailyValues !== null ? (
          <>
            <Text style={styles.sectionTitle}>Limits</Text>
            <Text style={styles.limitsNote}>Upper limits. Stay under 100%.</Text>
            <NutrientGrid nutrients={upperLimitNutrients} totals={load.data.totals} dailyValues={dailyValues} isLimit />
            <Text style={styles.sectionTitle}>Vitamins & minerals</Text>
            <NutrientGrid nutrients={intakeNutrients} totals={load.data.totals} dailyValues={dailyValues} isLimit={false} />
          </>
        ) : (
          !isFailed && <Loading />
        )}
        <Footnote>{"Nutrients USDA doesn't list for a food count as 0."}</Footnote>
      </ScrollView>
    </SafeAreaView>
  );
}

function NutrientGrid({
  nutrients,
  totals,
  dailyValues,
  isLimit,
}: {
  nutrients: readonly Micronutrient[];
  totals: Nutrients;
  dailyValues: DailyValues;
  isLimit: boolean;
}) {
  // Two cards a row; a limit past 100% takes a row of its own, and a card left alone stays half width.
  const rows: Micronutrient[][] = [];
  for (const nutrient of nutrients) {
    const isOver = isLimit && calculatePercent(totals[nutrient], dailyValues[nutrient]) > 100;
    const lastRow = rows[rows.length - 1];
    const isLastRowOpen = lastRow !== undefined && lastRow.length === 1 && !isOverRow(lastRow);
    if (!isOver && isLastRowOpen) lastRow.push(nutrient);
    else rows.push([nutrient]);
  }

  function isOverRow(row: Micronutrient[]): boolean {
    return isLimit && row.length === 1 && row[0] !== undefined && calculatePercent(totals[row[0]], dailyValues[row[0]]) > 100;
  }

  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row.join()} style={styles.gridRow}>
          {row.map((nutrient) => (
            <NutrientCard key={nutrient} nutrient={nutrient} eaten={totals[nutrient]} dailyValue={dailyValues[nutrient]} isLimit={isLimit} />
          ))}
          {row.length === 1 && !isOverRow(row) && <View style={styles.gridSpacer} />}
        </View>
      ))}
    </View>
  );
}

function calculatePercent(eaten: number, dailyValue: number): number {
  return Math.round((eaten / dailyValue) * 100);
}

// One nutrient: the % of its daily value, what was eaten of it, and a bar that stops at full width.
// An upper limit's card turns orange past 100%; another nutrient's bar turns teal at 100%.
function NutrientCard({ nutrient, eaten, dailyValue, isLimit }: { nutrient: Micronutrient; eaten: number; dailyValue: number; isLimit: boolean }) {
  const { label, unit } = nutrientDisplays[nutrient];
  const percent = calculatePercent(eaten, dailyValue);
  const barPercent = Math.min(percent, 100);
  const isOver = isLimit && percent > 100;
  const fillColor = isOver ? colors.orange : isLimit ? colors.limitBar : percent >= 100 ? colors.teal : colors.accent;

  return (
    <View style={[styles.card, isOver && styles.cardOver]} accessibilityLabel={`${label} daily value`}>
      <View style={styles.cardTop}>
        <Text style={styles.name} numberOfLines={1}>
          {label}
        </Text>
        {isLimit && (
          <View style={[styles.tag, isOver && styles.tagOver]}>
            <Text style={[styles.tagLabel, isOver && styles.tagLabelOver]}>{isOver ? "Over" : "Limit"}</Text>
          </View>
        )}
      </View>
      <Text style={[styles.percent, isOver && styles.percentOver]}>{`${percent}%`}</Text>
      <Text style={styles.amount}>{`${formatNutrientAmount(eaten)} / ${formatNutrientAmount(dailyValue)} ${unit}`}</Text>
      <View style={styles.bar} accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: barPercent }}>
        <View testID="bar-fill" style={[styles.barFill, { width: `${barPercent}%`, backgroundColor: fillColor }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  navBar: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  navButton: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 44,
  },
  navButtonLabel: {
    fontSize: 17,
    color: colors.accent,
  },
  content: {
    paddingBottom: 24,
  },
  title: {
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: 0.3,
    color: colors.text,
    paddingTop: 6,
    paddingHorizontal: 20,
    paddingBottom: 2,
  },
  subtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.text,
    marginTop: 16,
    marginHorizontal: 20,
    marginBottom: 10,
  },
  limitsNote: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
    marginTop: -2,
    marginHorizontal: 20,
    marginBottom: 10,
  },
  grid: {
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 6,
  },
  gridRow: {
    flexDirection: "row",
    gap: 10,
  },
  gridSpacer: {
    flex: 1,
  },
  card: {
    flex: 1,
    paddingTop: 14,
    paddingHorizontal: 14,
    paddingBottom: 13,
    borderRadius: 18,
    backgroundColor: colors.card,
    ...cardShadow,
  },
  cardOver: {
    backgroundColor: colors.orangeWash,
    borderWidth: 1.5,
    borderColor: colors.orangeLine,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  name: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },
  tag: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 6,
    backgroundColor: colors.fill,
  },
  tagOver: {
    backgroundColor: colors.orangeSoft,
  },
  tagLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: colors.textSecondary,
  },
  tagLabelOver: {
    color: colors.orangeText,
  },
  percent: {
    marginTop: 8,
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.5,
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  percentOver: {
    color: colors.orange,
  },
  amount: {
    marginTop: 4,
    fontSize: 12.5,
    color: colors.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  bar: {
    height: 6,
    marginTop: 10,
    borderRadius: 3,
    overflow: "hidden",
    backgroundColor: colors.fill,
  },
  barFill: {
    height: "100%",
    borderRadius: 3,
  },
});
