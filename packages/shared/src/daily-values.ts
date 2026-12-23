import type { NutrientKey } from "./food";
import type { Sex } from "./profile";

// The 16 nutrients of the Nutrients screen, in the units of `nutrientsSchema`.
export const micronutrientKeys = [
  "fiber",
  "sugar",
  "saturatedFat",
  "sodium",
  "potassium",
  "calcium",
  "iron",
  "magnesium",
  "zinc",
  "vitaminA",
  "vitaminC",
  "vitaminD",
  "vitaminE",
  "vitaminK",
  "vitaminB12",
  "folate",
] as const satisfies readonly NutrientKey[];

export type Micronutrient = (typeof micronutrientKeys)[number];

// The nutrients whose daily value is a most, not a least: past 100% means too much.
export const upperLimitNutrients = ["sodium", "sugar", "saturatedFat"] as const satisfies readonly Micronutrient[];

type UpperLimitNutrient = (typeof upperLimitNutrients)[number];

type IntakeNutrient = Exclude<Micronutrient, UpperLimitNutrient>;

// The place of an age's DRI group among 14–18, 19–30, 31–50, 51–70 and 71+; an 18-year-old counts in 14–18.
type AgeGroupIndex = 0 | 1 | 2 | 3 | 4;

function getAgeGroupIndex(age: number): AgeGroupIndex {
  if (age <= 18) return 0;
  if (age <= 30) return 1;
  if (age <= 50) return 2;
  if (age <= 70) return 3;
  return 4;
}

// One value per age group: 14–18, 19–30, 31–50, 51–70, 71+.
type ByAgeGroup = readonly [number, number, number, number, number];

// The NIH/IOM Dietary Reference Intakes: the RDA, else the AI (fiber, potassium, vitamin K).
const intakes: Record<Sex, Record<IntakeNutrient, ByAgeGroup>> = {
  female: {
    fiber: [26, 25, 25, 21, 21],
    potassium: [2300, 2600, 2600, 2600, 2600],
    calcium: [1300, 1000, 1000, 1200, 1200],
    iron: [15, 18, 18, 8, 8],
    magnesium: [360, 310, 320, 320, 320],
    zinc: [9, 8, 8, 8, 8],
    vitaminA: [700, 700, 700, 700, 700],
    vitaminC: [65, 75, 75, 75, 75],
    vitaminD: [15, 15, 15, 15, 20],
    vitaminE: [15, 15, 15, 15, 15],
    vitaminK: [75, 90, 90, 90, 90],
    vitaminB12: [2.4, 2.4, 2.4, 2.4, 2.4],
    folate: [400, 400, 400, 400, 400],
  },
  male: {
    fiber: [38, 38, 38, 30, 30],
    potassium: [3000, 3400, 3400, 3400, 3400],
    calcium: [1300, 1000, 1000, 1000, 1200],
    iron: [11, 8, 8, 8, 8],
    magnesium: [410, 400, 420, 420, 420],
    zinc: [11, 11, 11, 11, 11],
    vitaminA: [900, 900, 900, 900, 900],
    vitaminC: [75, 90, 90, 90, 90],
    vitaminD: [15, 15, 15, 15, 20],
    vitaminE: [15, 15, 15, 15, 15],
    vitaminK: [75, 120, 120, 120, 120],
    vitaminB12: [2.4, 2.4, 2.4, 2.4, 2.4],
    folate: [400, 400, 400, 400, 400],
  },
};

const sodiumLimitMg = 2300;
const sugarLimitGrams = 50;
const saturatedFatShareOfCalories = 0.1;
const kcalPerGramFat = 9;

export type DailyValues = Record<Micronutrient, number>;

// The daily value of each of the 16 nutrients for someone of `sex` and `age` eating `calorieTarget`
// kcal a day: the DRI of their group, and the upper limits for sodium, sugar and saturated fat.
export function getDailyValues({ sex, age, calorieTarget }: { sex: Sex; age: number; calorieTarget: number }): DailyValues {
  const groupIndex = getAgeGroupIndex(age);
  const table = intakes[sex];
  return {
    fiber: table.fiber[groupIndex],
    sugar: sugarLimitGrams,
    saturatedFat: (calorieTarget * saturatedFatShareOfCalories) / kcalPerGramFat,
    sodium: sodiumLimitMg,
    potassium: table.potassium[groupIndex],
    calcium: table.calcium[groupIndex],
    iron: table.iron[groupIndex],
    magnesium: table.magnesium[groupIndex],
    zinc: table.zinc[groupIndex],
    vitaminA: table.vitaminA[groupIndex],
    vitaminC: table.vitaminC[groupIndex],
    vitaminD: table.vitaminD[groupIndex],
    vitaminE: table.vitaminE[groupIndex],
    vitaminK: table.vitaminK[groupIndex],
    vitaminB12: table.vitaminB12[groupIndex],
    folate: table.folate[groupIndex],
  };
}
