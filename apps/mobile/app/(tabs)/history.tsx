import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { type DaySummary, type LogDate, addDays, getLocalDate } from "@plate/shared";
import { formatDayLabel } from "../../src/dates";
import { Card, Segmented } from "../../src/form-ui";
import { formatKcal } from "../../src/food-amounts";
import { LoadFailed, Loading, useLoad } from "../../src/load";
import { formatWholeNumber } from "../../src/measurements";
import { useBackend } from "../../src/session";
import { TabScreen } from "../../src/tab-screen";
import { colors } from "../../src/theme";
import { MacroLegend, WeekChart, type WeekChartMode } from "../../src/week-chart";

const modeOptions = [
  { value: "calories", label: "Calories" },
  { value: "macros", label: "Macros" },
] as const;

function calculateAverage(days: DaySummary[], pick: (day: DaySummary) => number): number {
  return days.reduce((total, day) => total + pick(day), 0) / Math.max(days.length, 1);
}

export default function HistoryScreen() {
  const backend = useBackend();
  const router = useRouter();
  const [today, setToday] = useState(() => getLocalDate(new Date()));
  const [mode, setMode] = useState<WeekChartMode>("calories");

  // The last 7 days ending today and the calorie target, read again each time History comes into view.
  const { load, reload } = useLoad(
    useCallback(async () => {
      const day = getLocalDate(new Date());
      setToday(day);
      const [days, goals] = await Promise.all([backend.getSummary(addDays(day, -6), day), backend.getGoals()]);
      return { days, calorieTarget: goals.calories.value };
    }, [backend]),
  );

  const openDay = (date: LogDate) => router.navigate({ pathname: "/", params: date < today ? { date } : {} });
  const firstDay = addDays(today, -6);

  return (
    <TabScreen title="History">
      <Text style={styles.subtitle}>
        Last 7 days · {formatDayLabel(firstDay).slice(4)} – {formatDayLabel(today).slice(4)}
      </Text>
      {load.status === "loading" && <Loading />}
      {load.status === "failed" && <LoadFailed message={"Your history couldn't be loaded."} onTryAgain={reload} />}
      {load.status === "loaded" && (
        <>
          <Card>
            <Segmented options={modeOptions} value={mode} onChange={setMode} />
            <View style={styles.heading}>
              <Text style={styles.average}>
                {mode === "calories"
                  ? `${formatKcal(calculateAverage(load.data.days, (day) => day.calories))} kcal`
                  : `${[
                      calculateAverage(load.data.days, (day) => day.protein),
                      calculateAverage(load.data.days, (day) => day.carbs),
                      calculateAverage(load.data.days, (day) => day.fat),
                    ]
                      .map(formatWholeNumber)
                      .join(" · ")} g`}
              </Text>
              <Text style={styles.averageNote}>
                {mode === "calories"
                  ? `Daily average · goal ${formatKcal(load.data.calorieTarget)}`
                  : "Average protein · carbs · fat"}
              </Text>
            </View>
            <View style={styles.chart}>
              <WeekChart days={load.data.days} mode={mode} calorieTarget={load.data.calorieTarget} today={today} onOpenDay={openDay} />
            </View>
            {mode === "macros" && <MacroLegend />}
            <Text style={styles.hint}>Tap a day to open it</Text>
          </Card>
          <WeekAverages days={load.data.days} />
          <Text style={styles.sectionTitle}>Days</Text>
          <DayList days={load.data.days} calorieTarget={load.data.calorieTarget} today={today} onOpenDay={openDay} />
        </>
      )}
    </TabScreen>
  );
}

const averageMacros = [
  { nutrient: "protein", label: "Protein", color: colors.teal },
  { nutrient: "carbs", label: "Carbs", color: colors.amber },
  { nutrient: "fat", label: "Fat", color: colors.rose },
] as const;

// The kcal, protein, carbs and fat eaten per day on average over the 7 days.
function WeekAverages({ days }: { days: DaySummary[] }) {
  return (
    <Card>
      <View style={styles.cardHead} accessibilityLabel="7-day average">
        <Text style={styles.cardTitle}>7-day average</Text>
        <Text style={styles.cardNote}>per day</Text>
      </View>
      <View style={styles.averages}>
        <View style={styles.averageItem} accessibilityLabel="Average kcal">
          <Text style={[styles.averageNumber, styles.averageKcal]}>{formatKcal(calculateAverage(days, (day) => day.calories))}</Text>
          <Text style={styles.averageLabel}>kcal</Text>
        </View>
        {averageMacros.map(({ nutrient, label, color }) => (
          <View key={nutrient} style={styles.averageItem} accessibilityLabel={`Average ${label.toLowerCase()}`}>
            <Text style={styles.averageNumber}>
              {formatWholeNumber(calculateAverage(days, (day) => day[nutrient]))}
              <Text style={styles.averageUnit}> g</Text>
            </Text>
            <View style={styles.averageLabelRow}>
              <View style={[styles.swatch, { backgroundColor: color }]} />
              <Text style={styles.averageLabel}>{label}</Text>
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}

// "Today", else the weekday and the day of the month, such as "Sun 22".
function formatDayRowLabel(date: LogDate, today: LogDate): string {
  if (date === today) return "Today";
  const [weekday, day] = formatDayLabel(date).split(" ");
  return `${weekday} ${day}`;
}

// The 7 days, newest first, each with a bar of its kcal against the calorie target; tap one to open it.
function DayList({
  days,
  calorieTarget,
  today,
  onOpenDay,
}: {
  days: DaySummary[];
  calorieTarget: number;
  today: LogDate;
  onOpenDay: (date: LogDate) => void;
}) {
  const scale = Math.max(calorieTarget, ...days.map((day) => day.calories), 1);
  return (
    <Card isFlush>
      {[...days].reverse().map((day, index) => {
        const label = formatDayRowLabel(day.date, today);
        const isOver = day.calories > calorieTarget;
        return (
          <Pressable
            key={day.date}
            accessibilityRole="button"
            accessibilityLabel={`Open ${label}, ${formatKcal(day.calories)} kcal eaten`}
            onPress={() => onOpenDay(day.date)}
            style={({ pressed }) => [styles.dayRow, index > 0 && styles.dayRowLine, pressed && styles.pressed]}
          >
            <Text style={styles.dayName}>{label}</Text>
            <View style={styles.dayBar}>
              <View
                style={[styles.dayBarFill, { width: `${(day.calories / scale) * 100}%` }, isOver && styles.dayBarOver]}
              />
            </View>
            <Text style={styles.dayKcal}>{formatKcal(day.calories)}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
          </Pressable>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  subtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: -8,
    marginHorizontal: 20,
    marginBottom: 14,
  },
  heading: {
    marginTop: 16,
  },
  average: {
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.4,
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  averageNote: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  chart: {
    marginTop: 14,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.text,
    marginTop: 8,
    marginHorizontal: 20,
    marginBottom: 10,
  },
  cardHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
  },
  cardNote: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  averages: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
  },
  averageItem: {
    flex: 1,
  },
  averageNumber: {
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  averageKcal: {
    color: colors.accent,
  },
  averageUnit: {
    fontSize: 14,
    fontWeight: "500",
  },
  averageLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  swatch: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  averageLabel: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  dayRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 50,
    paddingHorizontal: 16,
  },
  dayRowLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  pressed: {
    backgroundColor: colors.fill,
  },
  dayName: {
    width: 64,
    fontSize: 15,
    fontWeight: "500",
    color: colors.text,
  },
  dayBar: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
    backgroundColor: colors.fill,
  },
  dayBarFill: {
    height: "100%",
    borderRadius: 3,
    backgroundColor: colors.accent,
  },
  dayBarOver: {
    backgroundColor: colors.orange,
  },
  dayKcal: {
    width: 52,
    textAlign: "right",
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  hint: {
    fontSize: 12,
    color: colors.textTertiary,
    textAlign: "center",
    marginTop: 8,
  },
});
