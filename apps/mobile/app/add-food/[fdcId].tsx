import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  type Food,
  type Meal,
  type NewLogEntry,
  type Units,
  foodSchema,
  getLocalDate,
  logDateSchema,
  mealSchema,
  scaleNutrients,
} from "@plate/shared";
import { ApiError } from "../../src/api";
import { SearchUnavailable, SheetButton, SheetHeader, useCloseAddFood } from "../../src/add-food-sheet";
import { AmountCard, FoodHero, MacrosCard, MealPicker, SheetFootButton, getStartingAmount, useEntryAmount } from "../../src/entry-form";
import { formatKcal } from "../../src/food-amounts";
import { mealLabels } from "../../src/meals";
import { useProfile } from "../../src/profile";
import { useSession } from "../../src/session";
import { colors } from "../../src/theme";

// "missing" is a food USDA doesn't have, which no Try again can bring back; "failed" is any other failure.
type FoodLoad = { status: "loading" } | { status: "loaded"; food: Food } | { status: "missing" } | { status: "failed" };

// A food found in the search: its nutrition for the amount typed, and Add to put it in a meal.
export default function FoodScreen() {
  const router = useRouter();
  const closeAddFood = useCloseAddFood();
  const { requestWithSession } = useSession();
  const params = useLocalSearchParams<{ fdcId: string; meal?: string; date?: string }>();
  const { fdcId } = params;
  const [load, setLoad] = useState<FoodLoad>({ status: "loading" });

  // Counts the times Try again was pressed, so each press loads the food again.
  const [reloadCount, setReloadCount] = useState(0);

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
  }, [fdcId, requestWithSession, reloadCount]);

  function tryAgain() {
    setLoad({ status: "loading" });
    setReloadCount((count) => count + 1);
  }

  const meal = mealSchema.safeParse(params.meal);
  const date = logDateSchema.safeParse(params.date);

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
      {load.status === "loaded" && (
        <FoodEntryForm
          food={load.food}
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
  const { requestWithSession } = useSession();
  const { profileLoad } = useProfile();
  const units: Units = profileLoad.status === "loaded" ? profileLoad.profile.units : "metric";
  const amount = useEntryAmount({ serving: food.serving, units, start: getStartingAmount(food, units) });
  const [meal, setMeal] = useState<Meal>(startMeal);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const kcal = scaleNutrients(food.nutrientsPerGram, amount.grams ?? 0).kcal;

  async function add() {
    if (amount.entered === null) return;
    setIsBusy(true);
    setError(null);
    try {
      const body: NewLogEntry = { date, meal, food, ...amount.entered };
      await requestWithSession("/log/entries", { method: "POST", body });
      onAdded();
    } catch {
      setError("The food couldn't be added. Try again.");
      setIsBusy(false);
    }
  }

  return (
    <>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <FoodHero food={food} kcal={kcal} />
        <AmountCard amount={amount} serving={food.serving} units={units} />
        <MealPicker meal={meal} onChange={setMeal} />
        <MacrosCard food={food} amount={amount} units={units} />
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
    paddingBottom: 24,
  },
  error: {
    fontSize: 13,
    color: colors.rose,
    marginHorizontal: 20,
  },
});
