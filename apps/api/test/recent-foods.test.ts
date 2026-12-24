import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { type Food, type RecentFood, recentFoodsResponseSchema } from "@plate/shared";
import { buildApp } from "../src/app";
import { openDatabase } from "../src/database";
import { fakeUsdaClient } from "./support/fake-usda-client";

const noNutrients = {
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
  sugar: 0,
  saturatedFat: 0,
  sodium: 0,
  potassium: 0,
  calcium: 0,
  iron: 0,
  magnesium: 0,
  zinc: 0,
  vitaminA: 0,
  vitaminC: 0,
  vitaminD: 0,
  vitaminE: 0,
  vitaminK: 0,
  vitaminB12: 0,
  folate: 0,
};

// 380 kcal per 100 g; a serving of 40 g (½ cup).
const oats: Food = {
  fdcId: 173904,
  name: "Oats",
  brand: "Quaker",
  nutrientsPerGram: { ...noNutrients, calories: 3.8, protein: 0.13, carbs: 0.68, fat: 0.065 },
  serving: { label: "½ cup", grams: 40 },
};

// 160 kcal per 100 g; no serving.
const chickenBreast: Food = {
  fdcId: 171477,
  name: "Chicken breast, roasted",
  brand: null,
  nutrientsPerGram: { ...noNutrients, calories: 1.6, protein: 0.31, fat: 0.036 },
  serving: null,
};

function createNumberedFood(fdcId: number): Food {
  return { fdcId, name: `Food ${fdcId}`, brand: null, nutrientsPerGram: { ...noNutrients, calories: 1 }, serving: null };
}

describe("GET /recent-foods", () => {
  let app: FastifyInstance;
  let headers: { authorization: string };

  beforeEach(async () => {
    // Recent foods come from the log's own copies: any USDA call fails the test.
    const usdaClient = fakeUsdaClient({
      searchFoods: async () => {
        throw new Error("Recent foods must not search USDA");
      },
      getFood: async () => {
        throw new Error("Recent foods must not ask USDA for a food");
      },
    });
    app = buildApp({ database: openDatabase(":memory:"), usdaClient });
    headers = await signUp("tester@example.com");
  });

  afterEach(async () => {
    await app.close();
  });

  async function signUp(email: string) {
    const response = await app.inject({ method: "POST", url: "/auth/signup", payload: { email, password: "testpass123" } });
    return { authorization: `Bearer ${response.json().token}` };
  }

  async function addEntry(payload: object, as = headers) {
    const response = await app.inject({ method: "POST", url: "/log/entries", headers: as, payload });
    expect(response.statusCode).toBe(201);
    return response.json();
  }

  async function getRecentFoods(as = headers): Promise<RecentFood[]> {
    const response = await app.inject({ method: "GET", url: "/recent-foods", headers: as });
    expect(response.statusCode).toBe(200);
    return recentFoodsResponseSchema.parse(response.json()).foods;
  }

  it("is empty before anything is logged", async () => {
    expect(await getRecentFoods()).toEqual([]);
  });

  it("gives a logged food with its saved nutrition and its amount", async () => {
    await addEntry({ date: "2026-12-22", meal: "breakfast", food: oats, unit: "servings", quantity: 2 });

    expect(await getRecentFoods()).toEqual([{ food: oats, unit: "servings", quantity: 2, grams: 80 }]);
  });

  it("gives a food logged many times once, with its last amount, newest first", async () => {
    await addEntry({ date: "2026-12-20", meal: "breakfast", food: oats, unit: "grams", quantity: 50 });
    await addEntry({ date: "2026-12-21", meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 });
    await addEntry({ date: "2026-12-22", meal: "snacks", food: oats, unit: "servings", quantity: 1 });
    await addEntry({ date: "2026-12-22", meal: "breakfast", food: oats, unit: "grams", quantity: 80 });

    const foods = await getRecentFoods();
    expect(foods.map((recent) => recent.food.name)).toEqual(["Oats", "Chicken breast, roasted"]);
    expect(foods[0]).toMatchObject({ unit: "grams", quantity: 80, grams: 80 });
    expect(foods[1]).toMatchObject({ unit: "grams", quantity: 150, grams: 150 });
  });

  it("gives only the 20 most recent different foods", async () => {
    for (let fdcId = 1; fdcId <= 22; fdcId++) {
      await addEntry({ date: "2026-12-22", meal: "lunch", food: createNumberedFood(fdcId), unit: "grams", quantity: 100 });
    }

    const foods = await getRecentFoods();
    expect(foods).toHaveLength(20);
    expect(foods[0]?.food.fdcId).toBe(22);
    expect(foods[19]?.food.fdcId).toBe(3);
  });

  it("counts a food logged again as recent, ahead of foods logged since its first time", async () => {
    for (let fdcId = 1; fdcId <= 21; fdcId++) {
      await addEntry({ date: "2026-12-22", meal: "lunch", food: createNumberedFood(fdcId), unit: "grams", quantity: 100 });
    }
    await addEntry({ date: "2026-12-23", meal: "lunch", food: createNumberedFood(1), unit: "grams", quantity: 30 });

    const foods = await getRecentFoods();
    expect(foods).toHaveLength(20);
    expect(foods[0]).toMatchObject({ food: { fdcId: 1 }, quantity: 30 });
    expect(foods.map((recent) => recent.food.fdcId)).not.toContain(2);
  });

  it("gives only the foods of the user asking", async () => {
    const other = await signUp("other@example.com");
    await addEntry({ date: "2026-12-22", meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 }, other);

    expect(await getRecentFoods()).toEqual([]);
  });

  it("answers 401 without a session", async () => {
    const response = await app.inject({ method: "GET", url: "/recent-foods" });
    expect(response.statusCode).toBe(401);
  });
});
