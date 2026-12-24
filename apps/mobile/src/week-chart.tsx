import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Line, Rect } from "react-native-svg";
import type { DaySummary, LogDate } from "@plate/shared";
import { formatDayLabel } from "./dates";
import { formatKcal } from "./food-amounts";
import { colors } from "./theme";

export type WeekChartMode = "calories" | "macros";

const macroBars = [
  { key: "protein", label: "Protein", color: colors.teal },
  { key: "carbs", label: "Carbs", color: colors.amber },
  { key: "fat", label: "Fat", color: colors.rose },
] as const;

const chartHeight = 196;
const plotTop = 14;
const plotBottom = 156;
// Room on the right for the goal's label.
const goalLabelWidth = 44;
const weekdayAbbreviations = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function describeDay(day: DaySummary, mode: WeekChartMode): string {
  const label = formatDayLabel(day.date);
  if (mode === "calories") return `${label}, ${formatKcal(day.calories)} kcal`;
  return `${label}, ${macroBars.map(({ key }) => `${key} ${Math.round(day[key])} g`).join(", ")}`;
}

// The days' bars: calories against a line at `calorieTarget`, or protein, carbs and fat stacked in grams.
// Tapping a day calls `onOpenDay` with it.
export function WeekChart({
  days,
  mode,
  calorieTarget,
  today,
  onOpenDay,
}: {
  days: DaySummary[];
  mode: WeekChartMode;
  calorieTarget: number;
  today: LogDate;
  onOpenDay: (date: LogDate) => void;
}) {
  const [width, setWidth] = useState(320);
  const plotWidth = width - goalLabelWidth;
  const columnWidth = plotWidth / Math.max(days.length, 1);
  const barWidth = Math.min(28, columnWidth * 0.55);

  const highest =
    mode === "calories"
      ? Math.max(calorieTarget, ...days.map((day) => day.calories))
      : Math.max(...days.map((day) => day.protein + day.carbs + day.fat));
  const scaleMax = highest > 0 ? highest * 1.1 : 100;
  const convertToY = (value: number) => plotBottom - ((plotBottom - plotTop) * value) / scaleMax;
  const goalY = convertToY(calorieTarget);

  return (
    <View style={{ height: chartHeight }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <Svg width={width} height={chartHeight}>
        {[0, 0.25, 0.5, 0.75, 1].map((share) => {
          const y = plotBottom - (plotBottom - plotTop) * share;
          return <Line key={share} x1={0} x2={plotWidth} y1={y} y2={y} stroke={colors.fill} strokeWidth={1} />;
        })}
        {days.map((day, index) => {
          const x = columnWidth * index + (columnWidth - barWidth) / 2;
          if (mode === "calories") {
            const y = convertToY(day.calories);
            const fill = day.date === today ? colors.accent : colors.accentLine;
            return <Rect key={day.date} x={x} y={y} width={barWidth} height={plotBottom - y} rx={6} fill={fill} />;
          }
          let stackTop = plotBottom;
          return macroBars.map(({ key, color }) => {
            const height = plotBottom - convertToY(day[key]);
            stackTop -= height;
            return <Rect key={`${day.date}-${key}`} x={x} y={stackTop} width={barWidth} height={height} fill={color} />;
          });
        })}
        {mode === "calories" && (
          <Line
            x1={0}
            x2={plotWidth}
            y1={goalY}
            y2={goalY}
            stroke={colors.teal}
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
        )}
      </Svg>
      {mode === "calories" && (
        <View
          style={[styles.goalLabel, { top: goalY - 14 }]}
          accessible
          accessibilityLabel={`Calorie goal, ${formatKcal(calorieTarget)} kcal`}
        >
          <Text style={styles.goalTitle}>Goal</Text>
          <Text style={styles.goalValue}>{formatKcal(calorieTarget)}</Text>
        </View>
      )}
      <View style={[styles.columns, { width: plotWidth }]}>
        {days.map((day) => {
          const isToday = day.date === today;
          const weekday = weekdayAbbreviations[new Date(`${day.date}T12:00:00`).getDay()];
          return (
            <Pressable
              key={day.date}
              accessibilityRole="button"
              accessibilityLabel={describeDay(day, mode)}
              onPress={() => onOpenDay(day.date)}
              style={styles.column}
            >
              <Text style={[styles.weekday, isToday && styles.todayText]}>{weekday}</Text>
              <Text style={[styles.dayNumber, isToday && styles.todayText]}>{Number(day.date.slice(8))}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// The colours of the Macros bars.
export function MacroLegend() {
  return (
    <View style={styles.legend} accessibilityLabel="Macros legend">
      {macroBars.map(({ key, label, color }) => (
        <View key={key} style={styles.legendItem}>
          <View style={[styles.legendSwatch, { backgroundColor: color }]} />
          <Text style={styles.legendLabel}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  goalLabel: {
    position: "absolute",
    right: 0,
    width: goalLabelWidth - 6,
  },
  goalTitle: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.teal,
  },
  goalValue: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.teal,
    fontVariant: ["tabular-nums"],
  },
  columns: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    flexDirection: "row",
  },
  column: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: 4,
  },
  weekday: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.textTertiary,
  },
  dayNumber: {
    fontSize: 12,
    fontWeight: "500",
    color: colors.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  todayText: {
    fontWeight: "700",
    color: colors.accent,
  },
  legend: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 16,
    marginTop: 10,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendSwatch: {
    width: 10,
    height: 3,
    borderRadius: 2,
  },
  legendLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.textSecondary,
  },
});
