import { type EntryUnit, type Food, type Nutrients, type Serving, type Units, convertGramsToOunces, scaleNutrients } from "@plate/shared";
import { formatWholeNumber } from "./measurements";

const hundredGrams = 100;

// What a food's nutrition is shown for: its serving, or 100 g when USDA gives none.
export function getNutritionBasis(food: Food): Serving {
  return food.serving ?? { label: `${hundredGrams} g`, grams: hundredGrams };
}

export function scaleNutrientsToBasis(food: Food): Nutrients {
  return scaleNutrients(food.nutrientsPerGram, getNutritionBasis(food).grams);
}

// Every calorie number the app shows, whole with thousands separators: 1,046.
export function formatKcal(kcal: number): string {
  return formatWholeNumber(kcal);
}

// Grams to one decimal, without a trailing ".0": 28.8, 0.4, 18.
export function formatGrams(grams: number): string {
  return String(Math.round(grams * 10) / 10);
}

// Ounces to one decimal, without a trailing ".0": 5, 5.3.
export function formatOunces(grams: number): string {
  return String(Math.round(convertGramsToOunces(grams) * 10) / 10);
}

// A weight in the user's units: "150 g", or "5.3 oz" in imperial.
export function formatFoodWeight(grams: number, units: Units): string {
  return units === "imperial" ? `${formatOunces(grams)} oz` : `${formatGrams(grams)} g`;
}

// How much of a food an amount is: "150 g", "5 oz", "½ cup (40 g)", "2 × ½ cup (80 g)".
export function formatAmount({ unit, quantity, grams, serving }: { unit: EntryUnit; quantity: number; grams: number; serving: Serving | null }, units: Units): string {
  if (unit === "grams" || serving === null) return formatFoodWeight(grams, units);
  const servings = quantity === 1 ? serving.label : `${formatGrams(quantity)} × ${serving.label}`;
  return `${servings} (${formatFoodWeight(grams, units)})`;
}
