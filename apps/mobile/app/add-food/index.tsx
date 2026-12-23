import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import {
  type Food,
  type Meal,
  type NewLogEntry,
  type RecentFood,
  type Units,
  foodSearchResponseSchema,
  getLocalDate,
  logDateSchema,
  mealSchema,
  recentFoodsResponseSchema,
  scaleNutrients,
} from "@plate/shared";
import { SearchUnavailable, SheetButton, SheetHeader, useCloseAddFood } from "../../src/add-food-sheet";
import { formatAmount, formatKcal, scaleNutrientsToBasis, getNutritionBasis } from "../../src/food-amounts";
import { mealLabels } from "../../src/meals";
import { useProfile } from "../../src/profile";
import { useSession } from "../../src/session";
import { cardShadow, colors } from "../../src/theme";

// How long typing pauses before the search runs.
const searchDelayMs = 300;

type FoodSearch =
  | { status: "idle" }
  | { status: "searching"; query: string }
  | { status: "found"; query: string; foods: Food[] }
  | { status: "failed"; query: string };

export default function AddFoodScreen() {
  const router = useRouter();
  const closeAddFood = useCloseAddFood();
  const { requestWithSession } = useSession();
  const params = useLocalSearchParams<{ meal?: string; date?: string }>();
  const meal = mealSchema.safeParse(params.meal);
  const date = logDateSchema.safeParse(params.date);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<FoodSearch>({ status: "idle" });
  // Only the latest search may show its answer, whatever order the answers come in.
  const latestSearchNumber = useRef(0);

  const runSearch = useCallback(
    async (text: string) => {
      const searchNumber = ++latestSearchNumber.current;
      const trimmed = text.trim();
      if (trimmed === "") {
        setSearch({ status: "idle" });
        return;
      }
      setSearch({ status: "searching", query: trimmed });
      try {
        const answer = await requestWithSession(`/foods/search?q=${encodeURIComponent(trimmed)}`);
        const { foods } = foodSearchResponseSchema.parse(answer);
        if (searchNumber === latestSearchNumber.current) setSearch({ status: "found", query: trimmed, foods });
      } catch {
        if (searchNumber === latestSearchNumber.current) setSearch({ status: "failed", query: trimmed });
      }
    },
    [requestWithSession],
  );

  useEffect(() => {
    const timer = setTimeout(() => runSearch(query), searchDelayMs);
    return () => clearTimeout(timer);
  }, [query, runSearch]);

  function openFood(food: Food) {
    router.push({
      pathname: "/add-food/[fdcId]",
      params: {
        fdcId: String(food.fdcId),
        ...(meal.success && { meal: meal.data }),
        ...(params.date !== undefined && { date: params.date }),
      },
    });
  }

  return (
    <View style={styles.screen}>
      <SheetHeader
        title={meal.success ? `Add to ${mealLabels[meal.data]}` : "Add food"}
        left={<SheetButton label="Cancel" onPress={closeAddFood} />}
      />
      <View style={styles.searchField}>
        <Ionicons name="search" size={20} color={colors.textSecondary} />
        <TextInput
          accessibilityLabel="Search foods"
          placeholder="Search foods"
          placeholderTextColor={colors.textTertiary}
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => runSearch(query)}
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={styles.searchInput}
        />
      </View>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {query.trim() === "" && (
          <RecentFoods
            meal={meal.success ? meal.data : "breakfast"}
            date={date.success ? date.data : getLocalDate(new Date())}
            onAdded={closeAddFood}
          />
        )}
        {search.status === "searching" && <ActivityIndicator style={styles.searching} color={colors.textSecondary} />}
        {search.status === "failed" && <SearchUnavailable onTryAgain={() => runSearch(search.query)} />}
        {search.status === "found" && search.foods.length === 0 && (
          <Text style={styles.noFoods}>No foods found</Text>
        )}
        {search.status === "found" && search.foods.length > 0 && (
          <>
            <Text style={styles.resultsFor}>Results for “{search.query}”</Text>
            {search.foods.map((food) => (
              <FoodResult key={food.fdcId} food={food} onPress={() => openFood(food)} />
            ))}
            <View style={styles.source}>
              <Ionicons name="information-circle-outline" size={16} color={colors.textSecondary} />
              <Text style={styles.sourceText}>From USDA FoodData Central</Text>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

// The foods logged lately, to add again in one tap with their last amount; nothing when there are none.
function RecentFoods({ meal, date, onAdded }: { meal: Meal; date: string; onAdded: () => void }) {
  const { requestWithSession } = useSession();
  const { profileLoad } = useProfile();
  const units: Units = profileLoad.status === "loaded" ? profileLoad.profile.units : "metric";
  const [recentFoods, setRecentFoods] = useState<RecentFood[]>([]);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    requestWithSession("/recent-foods")
      .then((answer) => recentFoodsResponseSchema.parse(answer))
      .then(
        ({ foods }) => isCurrent && setRecentFoods(foods),
        () => undefined,
      );
    return () => {
      isCurrent = false;
    };
  }, [requestWithSession]);

  async function addRecentFood({ food, unit, quantity }: RecentFood) {
    setIsBusy(true);
    setError(null);
    try {
      const body: NewLogEntry = { date, meal, food, unit, quantity };
      await requestWithSession("/log/entries", { method: "POST", body });
      onAdded();
    } catch {
      setError("The food couldn't be added. Try again.");
      setIsBusy(false);
    }
  }

  if (recentFoods.length === 0) return null;

  return (
    <>
      <Text style={styles.sectionLabel}>Recent</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentFoods}>
        {recentFoods.map((recentFood) => (
          <RecentFoodCard
            key={recentFood.food.fdcId}
            recentFood={recentFood}
            units={units}
            isDisabled={isBusy}
            onPress={() => addRecentFood(recentFood)}
          />
        ))}
      </ScrollView>
      {error !== null && (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      )}
      <Text style={styles.footnote}>Tap a food to add it with the same amount as last time.</Text>
    </>
  );
}

function RecentFoodCard({
  recentFood,
  units,
  isDisabled,
  onPress,
}: {
  recentFood: RecentFood;
  units: Units;
  isDisabled: boolean;
  onPress: () => void;
}) {
  const { food, grams } = recentFood;
  const amount = formatAmount({ ...recentFood, serving: food.serving }, units);
  const kcal = formatKcal(scaleNutrients(food.nutrientsPerGram, grams).kcal);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Add ${food.name}, ${amount}, ${kcal} kcal again`}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [styles.recentFood, pressed && styles.pressed]}
    >
      <Text style={styles.recentFoodName} numberOfLines={2}>
        {food.name}
      </Text>
      <Text style={styles.recentFoodAmount} numberOfLines={1}>
        {amount}
      </Text>
      <View style={styles.recentFoodFoot}>
        <Text style={styles.recentFoodKcal}>
          <Text>{kcal}</Text>
          <Text style={styles.recentFoodKcalUnit}> kcal</Text>
        </Text>
        <View style={styles.recentFoodAdd}>
          <Ionicons name="add" size={18} color={colors.card} />
        </View>
      </View>
    </Pressable>
  );
}

// One food found: its name, its brand when it has one, and its kcal per serving or per 100 g.
function FoodResult({ food, onPress }: { food: Food; onPress: () => void }) {
  const basis = getNutritionBasis(food);
  const kcal = formatKcal(scaleNutrientsToBasis(food).kcal);
  const name = [food.name, food.brand].filter((part) => part !== null).join(", ");

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${kcal} kcal per ${basis.label}`}
      onPress={onPress}
      style={({ pressed }) => [styles.result, pressed && styles.pressed]}
    >
      <View style={styles.resultMain}>
        <Text style={styles.resultName}>{food.name}</Text>
        {food.brand !== null && <Text style={styles.resultBrand}>{food.brand}</Text>}
      </View>
      <View style={styles.resultKcal}>
        <Text style={styles.resultKcalNumber}>{kcal}</Text>
        <Text style={styles.resultKcalUnit}>kcal / {basis.label}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  searchField: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 44,
    marginTop: 2,
    marginHorizontal: 16,
    marginBottom: 6,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: colors.card,
    ...cardShadow,
  },
  searchInput: {
    flex: 1,
    fontSize: 17,
    color: colors.text,
    padding: 0,
  },
  body: {
    paddingBottom: 40,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginTop: 20,
    marginHorizontal: 20,
    marginBottom: 8,
  },
  recentFoods: {
    gap: 10,
    paddingTop: 2,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  recentFood: {
    width: 140,
    gap: 2,
    padding: 12,
    borderRadius: 18,
    backgroundColor: colors.card,
    ...cardShadow,
  },
  recentFoodName: {
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 19,
    height: 38,
    color: colors.text,
  },
  recentFoodAmount: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  recentFoodFoot: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  recentFoodKcal: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  recentFoodKcalUnit: {
    fontSize: 12,
    fontWeight: "500",
    color: colors.textSecondary,
  },
  recentFoodAdd: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
  },
  error: {
    fontSize: 13,
    color: colors.rose,
    marginHorizontal: 20,
  },
  footnote: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 6,
    marginHorizontal: 20,
  },
  searching: {
    marginTop: 32,
  },
  noFoods: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 48,
  },
  resultsFor: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.textSecondary,
    marginTop: 20,
    marginHorizontal: 20,
    marginBottom: 8,
  },
  result: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 10,
    paddingVertical: 14,
    paddingLeft: 16,
    paddingRight: 14,
    borderRadius: 18,
    backgroundColor: colors.card,
    ...cardShadow,
  },
  pressed: {
    opacity: 0.85,
  },
  resultMain: {
    flex: 1,
    minWidth: 0,
  },
  resultName: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  resultBrand: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  resultKcal: {
    alignItems: "flex-end",
    maxWidth: 110,
  },
  resultKcalNumber: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  resultKcalUnit: {
    fontSize: 12,
    fontWeight: "500",
    color: colors.textSecondary,
    textAlign: "right",
  },
  source: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
    marginHorizontal: 20,
  },
  sourceText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
});
