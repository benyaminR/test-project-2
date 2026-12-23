import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { type Food, foodSchema } from "@plate/shared";
import { ApiError } from "../../src/api";
import { SearchUnavailable, SheetButton, SheetHeader, useCloseAddFood } from "../../src/add-food-sheet";
import { formatGrams, formatKcal, scaleNutrientsToBasis, getNutritionBasis } from "../../src/food-amounts";
import { useSession } from "../../src/session";
import { cardShadow, colors } from "../../src/theme";

// "missing" is a food USDA doesn't have, which no Try again can bring back; "failed" is any other failure.
type FoodLoad = { status: "loading" } | { status: "loaded"; food: Food } | { status: "missing" } | { status: "failed" };

// A food found in the search: its name, brand, and calories and macros per serving or per 100 g.
export default function FoodScreen() {
  const router = useRouter();
  const closeAddFood = useCloseAddFood();
  const { requestWithSession } = useSession();
  const { fdcId } = useLocalSearchParams<{ fdcId: string }>();
  const [load, setLoad] = useState<FoodLoad>({ status: "loading" });

  // Counts the times Try again was pressed, so each press loads the food again.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    requestWithSession(`/foods/${encodeURIComponent(fdcId)}`)
      .then((answer) => foodSchema.parse(answer))
      .then(
        (food) => isCurrent && setLoad({ status: "loaded", food }),
        (error: unknown) =>
          isCurrent &&
          setLoad({ status: error instanceof ApiError && error.status === 404 ? "missing" : "failed" }),
      );
    return () => {
      isCurrent = false;
    };
  }, [fdcId, requestWithSession, attempt]);

  function tryAgain() {
    setLoad({ status: "loading" });
    setAttempt((count) => count + 1);
  }

  return (
    <View style={styles.screen}>
      <SheetHeader
        title="Food"
        left={<SheetButton label="Search" icon="chevron-back" onPress={() => router.back()} />}
        right={<SheetButton label="Cancel" onPress={closeAddFood} />}
      />
      {load.status === "loading" && <ActivityIndicator style={styles.loading} color={colors.textSecondary} />}
      {load.status === "missing" && (
        <Text style={styles.missing} accessibilityRole="alert">
          {"This food isn't in USDA FoodData Central."}
        </Text>
      )}
      {load.status === "failed" && <SearchUnavailable onTryAgain={tryAgain} />}
      {load.status === "loaded" && <FoodNutrition food={load.food} />}
    </View>
  );
}

function FoodNutrition({ food }: { food: Food }) {
  const basis = getNutritionBasis(food);
  const nutrients = scaleNutrientsToBasis(food);
  const basisLabel = food.serving === null ? `Per ${basis.label}` : `Per ${basis.label} (${formatGrams(basis.grams)} g)`;
  const macros = [
    { name: "Protein", grams: nutrients.protein, color: colors.teal },
    { name: "Carbs", grams: nutrients.carbs, color: colors.amber },
    { name: "Fat", grams: nutrients.fat, color: colors.rose },
  ];
  const macroGrams = macros.reduce((total, macro) => total + macro.grams, 0);

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <View style={[styles.card, styles.hero]}>
        <View style={styles.heroText}>
          <Text style={styles.name} accessibilityRole="header">
            {food.name}
          </Text>
          {food.brand !== null && <Text style={styles.brand}>{food.brand}</Text>}
          <View style={styles.sourceBadge}>
            <Ionicons name="checkmark" size={13} color={colors.accent} />
            <Text style={styles.sourceBadgeText}>USDA FoodData Central</Text>
          </View>
        </View>
        <View style={styles.kcal}>
          <Text style={styles.kcalNumber} accessibilityLabel="Calories">
            {formatKcal(nutrients.kcal)}
          </Text>
          <Text style={styles.kcalUnit}>kcal</Text>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>Macros</Text>
          <Text style={styles.basis}>{basisLabel}</Text>
        </View>
        <View style={styles.macroBar}>
          {macroGrams > 0 &&
            macros.map((macro) => (
              <View key={macro.name} style={{ flex: macro.grams / macroGrams, backgroundColor: macro.color }} />
            ))}
        </View>
        <View style={styles.legend}>
          {macros.map((macro) => (
            <View key={macro.name} style={styles.legendItem}>
              <View style={styles.legendName}>
                <View style={[styles.legendSwatch, { backgroundColor: macro.color }]} />
                <Text style={styles.legendNameText}>{macro.name}</Text>
              </View>
              <Text style={styles.legendValue} accessibilityLabel={macro.name}>
                {formatGrams(macro.grams)}
                <Text style={styles.legendUnit}> g</Text>
              </Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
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
  missing: {
    marginTop: 48,
    marginHorizontal: 32,
    fontSize: 15,
    textAlign: "center",
    color: colors.textSecondary,
  },
  body: {
    paddingTop: 4,
    paddingBottom: 40,
  },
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
});
