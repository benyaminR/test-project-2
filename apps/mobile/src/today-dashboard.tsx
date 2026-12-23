import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import type { GoalsResponse, Nutrients } from "@plate/shared";
import { formatWholeNumber } from "./measurements";
import { cardShadow, colors } from "./theme";

const ringSize = 130;
const ringStroke = 13;
const ringRadius = (ringSize - ringStroke) / 2;
const ringCircumference = 2 * Math.PI * ringRadius;

const barHeight = 8;

const macros = [
  { nutrient: "protein", label: "Protein", color: colors.teal, background: colors.tealSoft },
  { nutrient: "carbs", label: "Carbs", color: colors.amber, background: colors.amberSoft },
  { nutrient: "fat", label: "Fat", color: colors.rose, background: colors.roseSoft },
] as const;

// The top of Today: the calories left in a ring, with eaten and goal under it, and a bar for each
// macro, eaten against its target.
export function TodayDashboard({ goals, totals }: { goals: GoalsResponse; totals: Nutrients }) {
  const calorieTarget = goals.calories.value;
  const eaten = Math.round(totals.kcal);
  const left = calorieTarget - eaten;
  const isOver = left < 0;
  // The share of the ring drawn; full once the calorie target is reached.
  const drawn = calorieTarget <= 0 || eaten >= calorieTarget ? 1 : eaten / calorieTarget;
  const ringColor = isOver ? colors.orange : "url(#calorieRing)";

  return (
    <View style={styles.card} accessibilityLabel="Today's calories and macros">
      <View style={styles.hero}>
        <View style={styles.ringWrap} accessibilityLabel={isOver ? "Calories over" : "Calories left"}>
          <Svg width={ringSize} height={ringSize} viewBox={`0 0 ${ringSize} ${ringSize}`} style={styles.ring}>
            <Defs>
              <LinearGradient id="calorieRing" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={colors.accentLight} />
                <Stop offset="1" stopColor={colors.accent} />
              </LinearGradient>
            </Defs>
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
            <MacroBar key={macro.nutrient} {...macro} eaten={totals[macro.nutrient]} target={goals[macro.nutrient].value} />
          ))}
        </View>
      </View>
      <View style={styles.foot}>
        <Text style={styles.footText}>
          Eaten <Text style={styles.footValue}>{formatWholeNumber(eaten)}</Text>
        </Text>
        <Text style={styles.footText}>
          Goal <Text style={styles.footValue}>{`${formatWholeNumber(calorieTarget)} kcal`}</Text>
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
  const leftGrams = target - eatenGrams;
  // Stops at full once the target is reached; the percentage shows the true share.
  const share = target <= 0 ? (eatenGrams > 0 ? 1 : 0) : Math.min(1, eatenGrams / target);

  return (
    <View accessibilityLabel={label}>
      <View style={styles.macroHead}>
        <Text style={styles.macroName}>{label}</Text>
        {target > 0 && <Text style={styles.macroPercent}>{`${Math.round((eatenGrams / target) * 100)}%`}</Text>}
      </View>
      <View style={styles.macroHead}>
        <Text style={styles.macroLeft}>
          {`${formatWholeNumber(Math.abs(leftGrams))} g `}
          <Text style={styles.macroLeftUnit}>{leftGrams < 0 ? "over" : "left"}</Text>
        </Text>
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
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 16,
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
    gap: 12,
  },
  macroHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: 4,
  },
  macroName: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.textSecondary,
  },
  macroPercent: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  macroLeft: {
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: -0.2,
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  macroLeftUnit: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.textSecondary,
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
    fontSize: 32,
    lineHeight: 34,
    fontWeight: "700",
    letterSpacing: -0.5,
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  bigSub: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: "500",
    color: colors.textSecondary,
  },
  over: {
    color: colors.orange,
  },
  foot: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  footText: {
    fontSize: 13,
    color: colors.textSecondary,
    fontVariant: ["tabular-nums"],
  },
  footValue: {
    fontWeight: "600",
    color: colors.text,
  },
});
