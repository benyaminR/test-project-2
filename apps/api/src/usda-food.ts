import { z } from "zod";
import type { Food, NutrientKey, Nutrients, Serving } from "@plate/shared";

// The parts of a USDA FoodData Central food the backend reads. A search result lists its
// nutrients as `{ nutrientId, value }`, a food's details as `{ nutrient: { id }, amount }`;
// both give amounts per 100 g, whatever the data type.
const listedNutrientSchema = z.object({ nutrientId: z.number(), value: z.number() });
const detailedNutrientSchema = z.object({ nutrient: z.object({ id: z.number() }), amount: z.number() });

const usdaPortionSchema = z.object({
  gramWeight: z.number().nullish(),
  amount: z.number().nullish(),
  modifier: z.string().nullish(),
  portionDescription: z.string().nullish(),
  measureUnit: z.object({ name: z.string().nullish() }).nullish(),
});

export const usdaFoodSchema = z.object({
  fdcId: z.number().int().positive(),
  description: z.string(),
  brandName: z.string().nullish(),
  brandOwner: z.string().nullish(),
  servingSize: z.number().nullish(),
  servingSizeUnit: z.string().nullish(),
  householdServingFullText: z.string().nullish(),
  // Read entry by entry: an entry without an amount, such as a "Proximates" heading, is skipped.
  foodNutrients: z.array(z.unknown()).default([]),
  foodPortions: z.array(usdaPortionSchema).default([]),
});

export type UsdaFood = z.infer<typeof usdaFoodSchema>;

export const usdaSearchSchema = z.object({
  foods: z.array(usdaFoodSchema),
});

// USDA nutrient ids for each nutrient kept, the preferred one first. Foundation foods may give
// energy only by Atwater factors (2048, 2047), carbs only by summation (1050), and sugar as 1063.
const usdaNutrientIds: Record<NutrientKey, number[]> = {
  calories: [1008, 2048, 2047],
  protein: [1003],
  carbs: [1005, 1050],
  fat: [1004],
  fiber: [1079],
  sugar: [2000, 1063],
  saturatedFat: [1258],
  sodium: [1093],
  potassium: [1092],
  calcium: [1087],
  iron: [1089],
  magnesium: [1090],
  zinc: [1095],
  vitaminA: [1106],
  vitaminC: [1162],
  vitaminD: [1114],
  vitaminE: [1109],
  vitaminK: [1185],
  vitaminB12: [1178],
  folate: [1190],
};

// Serving units counted as grams; a millilitre counts as a gram.
const gramUnits = new Set(["g", "grm", "ml", "mlt"]);

function readPer100Grams(usdaFood: UsdaFood): Map<number, number> {
  const amounts = new Map<number, number>();
  for (const entry of usdaFood.foodNutrients) {
    const listed = listedNutrientSchema.safeParse(entry);
    if (listed.success) {
      amounts.set(listed.data.nutrientId, listed.data.value);
      continue;
    }
    const detailed = detailedNutrientSchema.safeParse(entry);
    if (detailed.success) amounts.set(detailed.data.nutrient.id, detailed.data.amount);
  }
  return amounts;
}

function readNutrientsPerGram(usdaFood: UsdaFood): Nutrients {
  const per100Grams = readPer100Grams(usdaFood);
  const nutrients = {} as Nutrients;
  for (const [key, ids] of Object.entries(usdaNutrientIds) as [NutrientKey, number[]][]) {
    const found = ids.map((id) => per100Grams.get(id)).find((amount) => amount !== undefined);
    // A nutrient USDA does not list counts as 0.
    nutrients[key] = Math.max(found ?? 0, 0) / 100;
  }
  return nutrients;
}

function formatNumber(value: number): string {
  return String(Math.round(value * 100) / 100);
}

// The Branded label serving when it is in g or ml, else the first portion with a gram weight.
function readServing(usdaFood: UsdaFood): Serving | null {
  const { servingSize, servingSizeUnit, householdServingFullText } = usdaFood;
  const servingUnit = servingSizeUnit?.toLowerCase() ?? "";
  if (typeof servingSize === "number" && servingSize > 0 && gramUnits.has(servingUnit)) {
    const unit = servingUnit.startsWith("m") ? "ml" : "g";
    const label = householdServingFullText?.trim() || `${formatNumber(servingSize)} ${unit}`;
    return { label, grams: servingSize };
  }

  for (const portion of usdaFood.foodPortions) {
    const { gramWeight, amount, measureUnit, modifier, portionDescription } = portion;
    if (typeof gramWeight !== "number" || gramWeight <= 0) continue;
    const unitName = measureUnit?.name === "undetermined" ? null : measureUnit?.name;
    const label =
      portionDescription?.trim() ||
      [typeof amount === "number" ? formatNumber(amount) : null, unitName, modifier]
        .map((part) => part?.trim())
        .filter((part) => part !== undefined && part !== null && part !== "")
        .join(" ");
    return { label: label || `${formatNumber(gramWeight)} g`, grams: gramWeight };
  }
  return null;
}

// Turns a USDA food, from a search or its details, into the one shape the app reads.
export function convertUsdaFood(usdaFood: UsdaFood): Food {
  return {
    fdcId: usdaFood.fdcId,
    name: usdaFood.description,
    brand: usdaFood.brandName?.trim() || usdaFood.brandOwner?.trim() || null,
    nutrientsPerGram: readNutrientsPerGram(usdaFood),
    serving: readServing(usdaFood),
  };
}
