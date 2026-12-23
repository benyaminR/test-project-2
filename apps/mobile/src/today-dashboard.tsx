import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Rect } from "react-native-svg";
import type { GoalsResponse, Nutrients } from "@plate/shared";
import { formatWholeNumber } from "./measurements";
import { cardShadow, colors } from "./theme";

const ringSize = 130;
const ringStroke = 13;
const ringRadius = (ringSize - ringStroke) / 2;
const ringCircumference = 2 * Math.PI * ringRadius;

const barHeight = 8;

const macros = [
  { name: "protein", label: "Protein", color: colors.teal, background: colors.tealSoft },
  { name: "carbs", label: "Carbs", color: colors.amber, background: colors.amberSoft },
  { name: "fat", label: "Fat", color: colors.rose, background: colors.roseSoft },
] as const;

// The top of Today: the calories left in a ring, with eaten and goal under it, and a bar for each
// macro, eaten against its target.
export function TodayDashboard({ goals, totals }: { goals: GoalsResponse; totals: Nutrients }) {
  const goal = goals.calories.value;
  const eaten = Math.round(totals.kcal);
  const left = goal - eaten;
  const isOver = left < 0;
  // The share of the ring drawn; full once the goal is reached.
  const drawn = goal <= 0 || eaten >= goal ? 1 : eaten / goal;
  const ringColor = isOver ? colors.orange : colors.accent;

  return (
    <View style={styles.card} accessibilityLabel="Today's calories and macros">
      <View style={styles.hero}>
        <View style={styles.ringWrap} accessibilityLabel={isOver ? "Calories over" : "Calories left"}>
          <Svg width={ringSize} height={ringSize} viewBox={`0 0 ${ringSize} ${ringSize}`} style={styles.ring}>
            <Circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={ringRadius}
              stroke={isOver ? colors.orangeSoft : colors.accentSoft}
              strokeWidth={ringStroke}
              fill="none"
            />
            {drawn > 0 && (
              <Circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                stroke={ringColor}
                strokeWidth={ringStroke}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`${drawn * ringCircumference} ${ringCircumference}`}
              />
            )}
          </Svg>
          <View style={styles.ringCenter}>
            <Text style={[styles.big, isOver && styles.over]}>{formatWholeNumber(Math.abs(left))}</Text>
            <Text style={[styles.bigSub, isOver && styles.over]}>{isOver ? "kcal over" : "kcal left"}</Text>
          </View>
        </View>
        <View style={styles.macros}>
          {macros.map((macro) => (
            <MacroBar key={macro.name} {...macro} eaten={totals[macro.name]} target={goals[macro.name].value} />
          ))}
        </View>
      </View>
      <View style={styles.foot}>
        <Text style={styles.footText}>
          Eaten <Text style={styles.footValue}>{formatWholeNumber(eaten)}</Text>
        </Text>
        <Text style={styles.footText}>
          Goal <Text style={styles.footValue}>{`${formatWholeNumber(goal)} kcal`}</Text>
        </Text>
      </View>
    </View>
  );
}

function MacroBar({
  label,
  color,
  background,
  eaten,
  target,
}: {
  label: string;
  color: string;
  background: string;
  eaten: number;
  target: number;
}) {
  const eatenGrams = Math.round(eaten);
  // Stops at full once the target is reached.
  const share = target <= 0 ? (eatenGrams > 0 ? 1 : 0) : Math.min(1, eatenGrams / target);

  return (
    <View accessibilityLabel={label}>
      <View style={styles.macroHead}>
        <Text style={styles.macroName}>{label}</Text>
        <Text style={styles.macroAmount}>{`${eatenGrams} / ${target} g`}</Text>
      </View>
      <Svg width="100%" height={barHeight}>
        <Rect width="100%" height={barHeight} rx={barHeight / 2} fill={background} />
        {share > 0 && <Rect width={`${share * 100}%`} height={barHeight} rx={barHeight / 2} fill={color} />}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 20,
    backgroundColor: colors.card,
    ...cardShadow,
  },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    padding: 18,
  },
  ringWrap: {
    width: ringSize,
    height: ringSize,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    transform: [{ rotate: "-90deg" }],
  },
  macros: {
    flex: 1,
    gap: 14,
  },
  macroHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: 6,
  },
  macroName: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },
  macroAmount: {
    fontSize: 12,
    color: colors.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  ringCenter: {
    alignItems: "center",
  },
  big: {
    fontSize: 30,
    fontWeight: "700",
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  bigSub: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  over: {
    color: colors.orange,
  },
  foot: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  footText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  footValue: {
    fontWeight: "600",
    color: colors.text,
  },
});
