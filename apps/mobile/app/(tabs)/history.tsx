import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import {
  type DaySummary,
  type LogDate,
  addDays,
  getLocalDate,
  goalsResponseSchema,
  summaryResponseSchema,
} from "@plate/shared";
import { formatDayLabel } from "../../src/dates";
import { Card, Segmented } from "../../src/form-ui";
import { formatWholeNumber } from "../../src/measurements";
import { useSession } from "../../src/session";
import { TabScreen } from "../../src/tab-screen";
import { colors } from "../../src/theme";
import { MacroLegend, WeekChart, type WeekChartMode } from "../../src/week-chart";

type WeekLoad = { status: "loading" } | { status: "loaded"; days: DaySummary[]; calorieTarget: number } | { status: "failed" };

const modeOptions = [
  { value: "calories", label: "Calories" },
  { value: "macros", label: "Macros" },
] as const;

function calculateAverage(days: DaySummary[], pick: (day: DaySummary) => number): number {
  return days.reduce((total, day) => total + pick(day), 0) / Math.max(days.length, 1);
}

export default function HistoryScreen() {
  const { requestWithSession } = useSession();
  const router = useRouter();
  const [today, setToday] = useState(() => getLocalDate(new Date()));
  const [load, setLoad] = useState<WeekLoad>({ status: "loading" });
  const [mode, setMode] = useState<WeekChartMode>("calories");

  // The last 7 days ending today and the calorie target, read again each time History comes into view.
  const read = useCallback(() => {
    let isCurrent = true;
    const day = getLocalDate(new Date());
    setToday(day);
    Promise.all([
      requestWithSession(`/summary?from=${addDays(day, -6)}&to=${day}`).then((body) => summaryResponseSchema.parse(body)),
      requestWithSession("/goals").then((body) => goalsResponseSchema.parse(body)),
    ]).then(
      ([summary, goals]) => isCurrent && setLoad({ status: "loaded", days: summary.days, calorieTarget: goals.calories.value }),
      () => isCurrent && setLoad({ status: "failed" }),
    );
    return () => {
      isCurrent = false;
    };
  }, [requestWithSession]);

  useFocusEffect(read);

  const openDay = (date: LogDate) => router.navigate({ pathname: "/", params: date < today ? { date } : {} });
  const firstDay = addDays(today, -6);

  return (
    <TabScreen title="History">
      <Text style={styles.subtitle}>
        Last 7 days · {formatDayLabel(firstDay).slice(4)} – {formatDayLabel(today).slice(4)}
      </Text>
      {load.status === "loading" && <ActivityIndicator color={colors.textSecondary} />}
      {load.status === "failed" && (
        <View style={styles.failed}>
          <Text style={styles.failedText} accessibilityRole="alert">
            {"Your history couldn't be loaded."}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setLoad({ status: "loading" });
              read();
            }}
            hitSlop={8}
          >
            <Text style={styles.tryAgain}>Try again</Text>
          </Pressable>
        </View>
      )}
      {load.status === "loaded" && (
        <Card>
          <Segmented options={modeOptions} value={mode} onChange={setMode} />
          <View style={styles.heading}>
            <Text style={styles.average}>
              {mode === "calories"
                ? `${formatWholeNumber(calculateAverage(load.days, (day) => day.kcal))} kcal`
                : `${[
                    calculateAverage(load.days, (day) => day.protein),
                    calculateAverage(load.days, (day) => day.carbs),
                    calculateAverage(load.days, (day) => day.fat),
                  ]
                    .map(formatWholeNumber)
                    .join(" · ")} g`}
            </Text>
            <Text style={styles.averageNote}>
              {mode === "calories"
                ? `Daily average · goal ${formatWholeNumber(load.calorieTarget)}`
                : "Average protein · carbs · fat"}
            </Text>
          </View>
          <View style={styles.chart}>
            <WeekChart days={load.days} mode={mode} calorieTarget={load.calorieTarget} today={today} onOpenDay={openDay} />
          </View>
          {mode === "macros" && <MacroLegend />}
          <Text style={styles.hint}>Tap a day to open it</Text>
        </Card>
      )}
    </TabScreen>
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
  failed: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginHorizontal: 20,
  },
  failedText: {
    flex: 1,
    fontSize: 15,
    color: colors.rose,
  },
  tryAgain: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.accent,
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
  hint: {
    fontSize: 12,
    color: colors.textTertiary,
    textAlign: "center",
    marginTop: 8,
  },
});
