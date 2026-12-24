import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import { type DailyValues, type GoalsResponse, type Micronutrient, type Nutrients, micronutrientKeys, upperLimitNutrients } from "@plate/shared";
import { formatKcal } from "./food-amounts";
import { formatWholeNumber } from "./measurements";
import { cardShadow, colors } from "./theme";

const ringSize = 130;
const ringStroke = 13;
const ringRadius = (ringSize - ringStroke) / 2;
const ringCircumference = 2 * Math.PI * ringRadius;

const macroRingSize = 56;
const macroRingStroke = 7;
const macroRingRadius = (macroRingSize - macroRingStroke) / 2;
const macroRingCircumference = 2 * Math.PI * macroRingRadius;

const macros = [
  { nutrient: "protein", label: "Protein", color: colors.teal, background: colors.tealSoft },
  { nutrient: "carbs", label: "Carbs", color: colors.amber, background: colors.amberSoft },
  { nutrient: "fat", label: "Fat", color: colors.rose, background: colors.roseSoft },
] as const;

// The top of Today: the calories left in a ring, with eaten and goal under it, and a small ring for
// each macro, eaten against its target.
export function TodayDashboard({ goals, totals }: { goals: GoalsResponse; totals: Nutrients }) {
  const calorieTarget = goals.calories.value;
  const eaten = Math.round(totals.calories);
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
            <Text style={[styles.big, isOver && styles.over]}>{formatKcal(Math.abs(left))}</Text>
            <Text style={[styles.bigSub, isOver && styles.over]}>{isOver ? "kcal over" : "kcal left"}</Text>
          </View>
        </View>
        <View style={styles.macros}>
          {macros.map((macro) => (
            <MacroRing key={macro.nutrient} {...macro} eaten={totals[macro.nutrient]} target={goals[macro.nutrient].value} />
          ))}
        </View>
      </View>
      <View style={styles.foot}>
        <Text style={styles.footText}>
          Eaten <Text style={styles.footValue}>{formatKcal(eaten)}</Text>
        </Text>
        <Text style={styles.footText}>
          Goal <Text style={styles.footValue}>{`${formatKcal(calorieTarget)} kcal`}</Text>
        </Text>
      </View>
    </View>
  );
}

// A macro: a small ring of the share of its target eaten, with the percentage inside, then the
// grams left and the grams eaten against the target.
function MacroRing({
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
  const center = macroRingSize / 2;

  return (
    <View style={styles.macro} accessibilityLabel={label}>
      <View
        style={styles.macroRingWrap}
        accessible
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
      >
        <Svg width={macroRingSize} height={macroRingSize} viewBox={`0 0 ${macroRingSize} ${macroRingSize}`} style={styles.ring}>
          <Circle cx={center} cy={center} r={macroRingRadius} stroke={background} strokeWidth={macroRingStroke} fill="none" />
          {share > 0 && (
            <Circle
              cx={center}
              cy={center}
              r={macroRingRadius}
              stroke={color}
              strokeWidth={macroRingStroke}
              fill="none"
              strokeDasharray={`${share * macroRingCircumference} ${macroRingCircumference}`}
            />
          )}
        </Svg>
        {target > 0 && <Text style={styles.macroPercent}>{`${Math.round((eatenGrams / target) * 100)}%`}</Text>}
      </View>
      <View style={styles.macroText}>
        <Text style={styles.macroName}>{label}</Text>
        <Text style={styles.macroLeft}>
          {`${formatWholeNumber(Math.abs(leftGrams))} g `}
          <Text style={styles.macroLeftUnit}>{leftGrams < 0 ? "over" : "left"}</Text>
        </Text>
        <Text style={styles.macroAmount}>{`${eatenGrams} / ${target} g`}</Text>
      </View>
    </View>
  );
}

// The short names the chips use.
const chipLabels: Record<Micronutrient, string> = {
  fiber: "Fiber",
  sugar: "Sugar",
  saturatedFat: "Sat. fat",
  sodium: "Sodium",
  potassium: "Potassium",
  calcium: "Calcium",
  iron: "Iron",
  magnesium: "Magnesium",
  zinc: "Zinc",
  vitaminA: "Vit A",
  vitaminC: "Vit C",
  vitaminD: "Vit D",
  vitaminE: "Vit E",
  vitaminK: "Vit K",
  vitaminB12: "Vit B12",
  folate: "Folate",
};

const maxChips = 3;
// Below this share of its daily value, a nutrient's chip stands out as low.
const lowPercent = 50;

export interface WatchedNutrient {
  nutrient: Micronutrient;
  percent: number;
  isOverLimit: boolean;
}

function isUpperLimit(nutrient: Micronutrient): boolean {
  return (upperLimitNutrients as readonly Micronutrient[]).includes(nutrient);
}

// The nutrients to watch, at most 3: every upper limit past 100% first, most over first, then the
// nutrients furthest below their daily value.
export function selectWatchedNutrients(totals: Nutrients, dailyValues: DailyValues): WatchedNutrient[] {
  const percents = micronutrientKeys
    .filter((nutrient) => dailyValues[nutrient] > 0)
    .map((nutrient) => ({ nutrient, percent: Math.round((totals[nutrient] / dailyValues[nutrient]) * 100) }));
  const overLimits = percents
    .filter(({ nutrient, percent }) => isUpperLimit(nutrient) && percent > 100)
    .sort((first, second) => second.percent - first.percent)
    .map((each) => ({ ...each, isOverLimit: true }));
  const lowest = percents
    .filter(({ nutrient, percent }) => !isUpperLimit(nutrient) && percent < 100)
    .sort((first, second) => first.percent - second.percent)
    .map((each) => ({ ...each, isOverLimit: false }));
  return [...overLimits, ...lowest].slice(0, maxChips);
}

// A row of chips, such as "Sodium 111%" and "Vit D 21%", for the nutrients to watch.
export function NutrientChips({ totals, dailyValues }: { totals: Nutrients; dailyValues: DailyValues }) {
  return (
    <View style={styles.chips}>
      {selectWatchedNutrients(totals, dailyValues).map(({ nutrient, percent, isOverLimit }) => {
        const isLow = !isOverLimit && percent < lowPercent;
        return (
          <View
            key={nutrient}
            style={[styles.chip, isOverLimit && styles.chipOver, isLow && styles.chipLow]}
            accessibilityLabel={`${chipLabels[nutrient]} ${percent}%`}
          >
            {isOverLimit && <Ionicons name="warning-outline" size={14} color={colors.orangeText} />}
            <Text style={[styles.chipLabel, isOverLimit && styles.chipLabelOver, isLow && styles.chipLabelLow]}>
              {`${chipLabels[nutrient]} `}
              <Text style={styles.chipPercent}>{`${percent}%`}</Text>
            </Text>
          </View>
        );
      })}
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
    gap: 8,
  },
  macro: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  macroRingWrap: {
    width: macroRingSize,
    height: macroRingSize,
    alignItems: "center",
    justifyContent: "center",
  },
  macroText: {
    flex: 1,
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
  chips: {
    flexBasis: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 2,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: colors.fill,
  },
  chipOver: {
    backgroundColor: colors.orangeSoft,
  },
  chipLow: {
    backgroundColor: colors.accentSoft,
  },
  chipLabel: {
    fontSize: 13.5,
    fontWeight: "500",
    color: colors.text,
  },
  chipLabelOver: {
    color: colors.orangeText,
  },
  chipLabelLow: {
    color: colors.accent,
  },
  chipPercent: {
    fontWeight: "700",
  },
});
