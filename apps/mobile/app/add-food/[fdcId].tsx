import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import {
  type Food,
  type Meal,
  type NewLogEntry,
  type Units,
  getLocalDate,
  logDateSchema,
  mealSchema,
  scaleNutrients,
} from "@plate/shared";
import { ApiError } from "../../src/api";
import { SearchUnavailable, SheetButton, SheetHeader, useCloseAddFood } from "../../src/add-food-sheet";
import {
  AmountCard,
  FoodHero,
  MacrosCard,
  MealPicker,
  NutritionSummary,
  SheetFootButton,
  getStartingAmount,
  useEntryAmount,
} from "../../src/entry-form";
import { formatKcal } from "../../src/food-amounts";
import { Loading, useLoad } from "../../src/load";
import { mealLabels } from "../../src/meals";
import { useProfile } from "../../src/profile";
import { useBackend } from "../../src/session";
import { colors } from "../../src/theme";

// A food found in the search: its nutrition for the amount typed, and Add to put it in a meal.
export default function FoodScreen() {
  const router = useRouter();
  const closeAddFood = useCloseAddFood();
  const backend = useBackend();
  const params = useLocalSearchParams<{ fdcId: string; meal?: string; date?: string }>();
  const { fdcId } = params;
  const { load, reload } = useLoad(useCallback(() => backend.getFood(fdcId), [backend, fdcId]));
  // A food USDA doesn't have, which no Try again can bring back; any other failure can be tried again.
  const isMissing = load.status === "failed" && load.error instanceof ApiError && load.error.status === 404;

  const meal = mealSchema.safeParse(params.meal);
  const date = logDateSchema.safeParse(params.date);

  return (
    <View style={styles.screen}>
      <SheetHeader
        title="Food"
        left={<SheetButton label="Search" icon="chevron-back" onPress={() => router.back()} />}
        right={<SheetButton label="Cancel" onPress={closeAddFood} />}
      />
      {load.status === "loading" && <Loading />}
      {isMissing && (
        <Text style={styles.missing} accessibilityRole="alert">
          {"This food isn't in USDA FoodData Central."}
        </Text>
      )}
      {load.status === "failed" && !isMissing && <SearchUnavailable onTryAgain={reload} />}
      {load.status === "loaded" && (
        <FoodEntryForm
          food={load.data}
          startMeal={meal.success ? meal.data : "breakfast"}
          date={date.success ? date.data : getLocalDate(new Date())}
          onAdded={closeAddFood}
        />
      )}
    </View>
  );
}

function FoodEntryForm({
  food,
  startMeal,
  date,
  onAdded,
}: {
  food: Food;
  startMeal: Meal;
  date: string;
  onAdded: () => void;
}) {
  const backend = useBackend();
  const { profileLoad } = useProfile();
  const units: Units = profileLoad.status === "loaded" ? profileLoad.profile.units : "metric";
  const amount = useEntryAmount({ serving: food.serving, units, start: getStartingAmount(food, units) });
  const [meal, setMeal] = useState<Meal>(startMeal);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const kcal = scaleNutrients(food.nutrientsPerGram, amount.grams ?? 0).calories;

  async function add() {
    if (amount.entered === null) return;
    setIsBusy(true);
    setError(null);
    try {
      const body: NewLogEntry = { date, meal, food, ...amount.entered };
      await backend.addEntry(body);
      onAdded();
    } catch {
      setError("The food couldn't be added. Try again.");
      setIsBusy(false);
    }
  }

  return (
    <>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <FoodHero food={food} kcal={kcal} grams={amount.grams} units={units} />
        <AmountCard amount={amount} serving={food.serving} units={units} />
        <MealPicker meal={meal} onChange={setMeal} />
        <MacrosCard food={food} amount={amount} units={units} />
        <NutritionSummary food={food} grams={amount.grams} units={units} />
        {error !== null && (
          <Text style={styles.error} accessibilityRole="alert">
            {error}
          </Text>
        )}
      </ScrollView>
      <SheetFootButton
        label={`Add to ${mealLabels[meal]} · ${formatKcal(kcal)} kcal`}
        onPress={add}
        isDisabled={amount.entered === null || isBusy}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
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
    paddingBottom: 24,
  },
  error: {
    fontSize: 13,
    color: colors.rose,
    marginHorizontal: 20,
  },
});
