import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { type Food, foodSearchResponseSchema, mealSchema } from "@plate/shared";
import { SearchUnavailable, SheetButton, SheetHeader, useCloseAddFood } from "../../src/add-food-sheet";
import { formatKcal, scaleNutrientsToBasis, getNutritionBasis } from "../../src/food-amounts";
import { mealNames } from "../../src/meals";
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
        title={meal.success ? `Add to ${mealNames[meal.data]}` : "Add food"}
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
