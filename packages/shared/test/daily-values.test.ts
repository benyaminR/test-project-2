import { describe, expect, it } from "vitest";
import { getDailyValues, upperLimitNutrients } from "../src";

// Expected values are the NIH Office of Dietary Supplements DRI tables (RDA, else AI).
describe("getDailyValues", () => {
  it("gives a woman of 30 the RDA or AI of the 19–30 group", () => {
    expect(getDailyValues({ sex: "female", age: 30, calorieTarget: 2000 })).toMatchObject({
      fiber: 25,
      potassium: 2600,
      calcium: 1000,
      iron: 18,
      magnesium: 310,
      zinc: 8,
      vitaminA: 700,
      vitaminC: 75,
      vitaminD: 15,
      vitaminE: 15,
      vitaminK: 90,
      vitaminB12: 2.4,
      folate: 400,
    });
  });

  it("gives a man of 40 the RDA or AI of the 31–50 group", () => {
    expect(getDailyValues({ sex: "male", age: 40, calorieTarget: 2500 })).toMatchObject({
      fiber: 38,
      potassium: 3400,
      calcium: 1000,
      iron: 8,
      magnesium: 420,
      zinc: 11,
      vitaminA: 900,
      vitaminC: 90,
      vitaminD: 15,
      vitaminE: 15,
      vitaminK: 120,
      vitaminB12: 2.4,
      folate: 400,
    });
  });

  it("counts an 18-year-old in the 14–18 group", () => {
    expect(getDailyValues({ sex: "female", age: 18, calorieTarget: 2000 })).toMatchObject({
      fiber: 26,
      potassium: 2300,
      calcium: 1300,
      iron: 15,
      magnesium: 360,
      zinc: 9,
      vitaminC: 65,
      vitaminK: 75,
    });
    expect(getDailyValues({ sex: "male", age: 18, calorieTarget: 2500 })).toMatchObject({
      potassium: 3000,
      calcium: 1300,
      iron: 11,
      magnesium: 410,
      vitaminC: 75,
      vitaminK: 75,
    });
  });

  it("gives a woman of 51 and 70 the 51–70 values: more calcium, less iron and fiber", () => {
    for (const age of [51, 70]) {
      expect(getDailyValues({ sex: "female", age, calorieTarget: 1800 })).toMatchObject({
        fiber: 21,
        calcium: 1200,
        iron: 8,
        magnesium: 320,
        vitaminD: 15,
      });
    }
  });

  it("gives a man of 71 and over more calcium and vitamin D", () => {
    expect(getDailyValues({ sex: "male", age: 71, calorieTarget: 2000 })).toMatchObject({
      fiber: 30,
      calcium: 1200,
      vitaminD: 20,
    });
    expect(getDailyValues({ sex: "male", age: 65, calorieTarget: 2000 })).toMatchObject({ calcium: 1000, vitaminD: 15 });
  });

  it("limits sodium to 2300 mg, sugar to 50 g and saturated fat to 10% of the calorie target", () => {
    // 10% of 1800 kcal is 180 kcal, 20 g of fat at 9 kcal a gram.
    expect(getDailyValues({ sex: "female", age: 30, calorieTarget: 1800 })).toMatchObject({
      sodium: 2300,
      sugar: 50,
      saturatedFat: 20,
    });
  });

  it("names sodium, sugar and saturated fat as the upper limits", () => {
    expect([...upperLimitNutrients].sort()).toEqual(["saturatedFat", "sodium", "sugar"]);
  });
});
