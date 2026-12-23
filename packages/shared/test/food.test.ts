import { describe, expect, it } from "vitest";
import { type Nutrients, foodSchema, foodSearchResponseSchema, nutrientsForGrams } from "../src";

const nutrientsPerGram: Nutrients = {
  kcal: 0.89,
  protein: 0.0109,
  carbs: 0.2284,
  fat: 0.0033,
  fiber: 0.026,
  sugar: 0.1223,
  saturatedFat: 0.00112,
  sodium: 0.01,
  potassium: 3.58,
  calcium: 0.05,
  iron: 0.0026,
  magnesium: 0.27,
  zinc: 0.0015,
  vitaminA: 0.03,
  vitaminC: 0.087,
  vitaminD: 0,
  vitaminE: 0.001,
  vitaminK: 0.005,
  vitaminB12: 0,
  folate: 0.2,
};

const banana = {
  fdcId: 173944,
  name: "Bananas, raw",
  brand: null,
  nutrientsPerGram,
  serving: { label: "1 NLEA serving", grams: 126 },
};

describe("foodSchema", () => {
  it("accepts a food with a serving, and one without", () => {
    expect(foodSchema.parse(banana)).toEqual(banana);
    expect(foodSchema.parse({ ...banana, serving: null }).serving).toBeNull();
  });

  it("accepts a brand", () => {
    expect(foodSchema.parse({ ...banana, brand: "Fage" }).brand).toBe("Fage");
  });

  it("rejects a food missing a nutrient", () => {
    const withoutFolate: Partial<Nutrients> = { ...nutrientsPerGram };
    delete withoutFolate.folate;
    expect(foodSchema.safeParse({ ...banana, nutrientsPerGram: withoutFolate }).success).toBe(false);
  });

  it("rejects a serving of no grams", () => {
    expect(foodSchema.safeParse({ ...banana, serving: { label: "1 pinch", grams: 0 } }).success).toBe(false);
  });
});

describe("foodSearchResponseSchema", () => {
  it("accepts a list of foods, empty or not", () => {
    expect(foodSearchResponseSchema.parse({ foods: [banana] })).toEqual({ foods: [banana] });
    expect(foodSearchResponseSchema.parse({ foods: [] })).toEqual({ foods: [] });
  });
});

describe("nutrientsForGrams", () => {
  it("gives the nutrients of a weight of the food", () => {
    const nutrients = nutrientsForGrams(nutrientsPerGram, 100);

    expect(nutrients.kcal).toBeCloseTo(89);
    expect(nutrients.protein).toBeCloseTo(1.09);
    expect(nutrients.potassium).toBeCloseTo(358);
    expect(nutrients.folate).toBeCloseTo(20);
    expect(nutrients.vitaminD).toBe(0);
  });

  it("gives nothing for 0 g", () => {
    expect(Object.values(nutrientsForGrams(nutrientsPerGram, 0)).every((value) => value === 0)).toBe(true);
  });
});
