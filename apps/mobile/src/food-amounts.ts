import { type Food, type Nutrients, nutrientsForGrams } from "@plate/shared";

const hundredGrams = 100;

// What a food's nutrition is shown for: its serving, or 100 g when USDA gives none.
export function nutritionBasis(food: Food): { label: string; grams: number } {
  return food.serving ?? { label: `${hundredGrams} g`, grams: hundredGrams };
}

export function nutrientsOfBasis(food: Food): Nutrients {
  return nutrientsForGrams(food.nutrientsPerGram, nutritionBasis(food).grams);
}

export function formatKcal(kcal: number): string {
  return String(Math.round(kcal));
}

// Grams to one decimal, without a trailing ".0": 28.8, 0.4, 18.
export function formatGrams(grams: number): string {
  return String(Math.round(grams * 10) / 10);
}
