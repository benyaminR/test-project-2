import { z } from "zod";
import type { ActivityLevel, Profile, Sex, WeightGoal } from "./profile";

export const targetNames = ["calories", "protein", "carbs", "fat"] as const;
export type TargetName = (typeof targetNames)[number];

// A target the user set, or `null` for the calculated one.
const overrideSchema = z.int().min(0).max(20000).nullable();

// The body of `PUT /goals`: one override per target.
export const goalOverridesSchema = z.object({
  calories: overrideSchema,
  protein: overrideSchema,
  carbs: overrideSchema,
  fat: overrideSchema,
});

export type GoalOverrides = z.infer<typeof goalOverridesSchema>;

// One daily target: the one in force, the one worked out from the profile, and whether the user set it.
export const targetSchema = z.object({
  value: z.number(),
  calculated: z.number(),
  isOverridden: z.boolean(),
});

export type Target = z.infer<typeof targetSchema>;

// What `GET /goals` and `PUT /goals` answer. Calories in kcal, the macros in grams.
export const goalsResponseSchema = z.object({
  calories: targetSchema,
  protein: targetSchema,
  carbs: targetSchema,
  fat: targetSchema,
});

export type GoalsResponse = z.infer<typeof goalsResponseSchema>;

const activityFactors: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  veryActive: 1.9,
};

const weightGoalAdjustments: Record<WeightGoal, number> = { lose: -500, keep: 0, gain: 300 };

const calorieFloors: Record<Sex, number> = { female: 1200, male: 1500 };

const proteinPerKg = 1.8;
const fatShareOfCalories = 0.25;
const kcalPerGramFat = 9;
const kcalPerGramProteinOrCarbs = 4;

function createTarget(calculated: number, override: number | null): Target {
  return override === null
    ? { value: calculated, calculated, isOverridden: false }
    : { value: override, calculated, isOverridden: true };
}

// The daily targets of a profile: Mifflin-St Jeor × activity factor, adjusted for the weight goal and kept
// above the floor; protein from the weight, fat a share of the calories in force, carbs the rest.
// An overridden target stays as set, and the calories in force flow into the calculated fat and carbs.
export function calculateGoals(profile: Profile, overrides: GoalOverrides): GoalsResponse {
  const { sex, age, heightCm, weightKg, activityLevel, weightGoal } = profile;
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === "male" ? 5 : -161);
  const calculatedCalories = Math.max(
    calorieFloors[sex],
    Math.round(bmr * activityFactors[activityLevel] + weightGoalAdjustments[weightGoal]),
  );
  const calories = createTarget(calculatedCalories, overrides.calories);

  const proteinGrams = overrides.protein ?? weightKg * proteinPerKg;
  const fatGrams = overrides.fat ?? (calories.value * fatShareOfCalories) / kcalPerGramFat;
  const carbsGrams = Math.max(
    0,
    (calories.value - proteinGrams * kcalPerGramProteinOrCarbs - fatGrams * kcalPerGramFat) / kcalPerGramProteinOrCarbs,
  );

  return {
    calories,
    protein: createTarget(Math.round(weightKg * proteinPerKg), overrides.protein),
    fat: createTarget(Math.round((calories.value * fatShareOfCalories) / kcalPerGramFat), overrides.fat),
    carbs: createTarget(Math.round(carbsGrams), overrides.carbs),
  };
}

export const noGoalOverrides: GoalOverrides = { calories: null, protein: null, carbs: null, fat: null };
