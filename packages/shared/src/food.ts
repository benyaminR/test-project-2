import { z } from "zod";

const amountSchema = z.number().nonnegative();

// A food's nutrients for some weight: calories in kcal; grams of protein, carbs, fat, fiber, sugar and saturated
// fat; mg of sodium, potassium, calcium, iron, magnesium, zinc, vitamin C and vitamin E; µg of
// vitamin A (RAE), vitamin D, vitamin K, vitamin B12 and folate (DFE).
export const nutrientsSchema = z.object({
  calories: amountSchema,
  protein: amountSchema,
  carbs: amountSchema,
  fat: amountSchema,
  fiber: amountSchema,
  sugar: amountSchema,
  saturatedFat: amountSchema,
  sodium: amountSchema,
  potassium: amountSchema,
  calcium: amountSchema,
  iron: amountSchema,
  magnesium: amountSchema,
  zinc: amountSchema,
  vitaminA: amountSchema,
  vitaminC: amountSchema,
  vitaminD: amountSchema,
  vitaminE: amountSchema,
  vitaminK: amountSchema,
  vitaminB12: amountSchema,
  folate: amountSchema,
});

export type Nutrients = z.infer<typeof nutrientsSchema>;

export type NutrientKey = keyof Nutrients;

export const nutrientKeys = nutrientsSchema.keyof().options;

// A serving USDA gives for a food, such as "1 cup" of 240 g.
export const servingSchema = z.object({
  label: z.string().min(1),
  grams: z.number().positive(),
});

export type Serving = z.infer<typeof servingSchema>;

// A USDA FoodData Central food, as the backend answers it.
export const foodSchema = z.object({
  fdcId: z.number().int().positive(),
  name: z.string(),
  brand: z.string().nullable(),
  nutrientsPerGram: nutrientsSchema,
  serving: servingSchema.nullable(),
});

export type Food = z.infer<typeof foodSchema>;

// What `GET /foods/search?q=` answers.
export const foodSearchResponseSchema = z.object({
  foods: z.array(foodSchema),
});

export type FoodSearchResponse = z.infer<typeof foodSearchResponseSchema>;

// The nutrients of `grams` of a food.
export function scaleNutrients(nutrientsPerGram: Nutrients, grams: number): Nutrients {
  const scaled = { ...nutrientsPerGram };
  for (const key of nutrientKeys) scaled[key] = nutrientsPerGram[key] * grams;
  return scaled;
}
