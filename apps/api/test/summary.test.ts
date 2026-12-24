import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Food } from "@plate/shared";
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

// 160 kcal, 31 g protein, 0 g carbs, 3.6 g fat per 100 g; no serving.
const chickenBreast: Food = {
  fdcId: 171477,
  name: "Chicken breast, roasted",
  brand: null,
  nutrientsPerGram: { ...noNutrients, calories: 1.6, protein: 0.31, fat: 0.036 },
  serving: null,
};

// 380 kcal, 13 g protein, 68 g carbs, 6.5 g fat per 100 g; a serving of 40 g (½ cup).
const oats: Food = {
  fdcId: 173904,
  name: "Oats",
  brand: "Quaker",
  nutrientsPerGram: { ...noNutrients, calories: 3.8, protein: 0.13, carbs: 0.68, fat: 0.065 },
  serving: { label: "½ cup", grams: 40 },
};

describe("GET /summary", () => {
  let app: FastifyInstance;
  let headers: { authorization: string };

  beforeEach(async () => {
    app = buildApp({ database: openDatabase(":memory:"), usdaClient: fakeUsdaClient() });
    headers = await signUp("tester@example.com");
  });

  afterEach(async () => {
    await app.close();
  });

  async function signUp(email: string) {
    const response = await app.inject({ method: "POST", url: "/auth/signup", payload: { email, password: "testpass123" } });
    return { authorization: `Bearer ${response.json().token}` };
  }

  function addEntry(payload: object, as = headers) {
    return app.inject({ method: "POST", url: "/log/entries", headers: as, payload });
  }

  function getSummary(query: string, as = headers) {
    return app.inject({ method: "GET", url: `/summary?${query}`, headers: as });
  }

  it("gives kcal, protein, carbs and fat for each day from `from` to `to`, 0 for days with nothing logged", async () => {
    await addEntry({ date: "2026-12-17", meal: "breakfast", food: oats, unit: "grams", quantity: 100 });
    await addEntry({ date: "2026-12-20", meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 });
    await addEntry({ date: "2026-12-20", meal: "breakfast", food: oats, unit: "servings", quantity: 2 });
    await addEntry({ date: "2026-12-23", meal: "dinner", food: chickenBreast, unit: "grams", quantity: 200 });

    const response = await getSummary("from=2026-12-17&to=2026-12-23");

    expect(response.statusCode).toBe(200);
    const zero = { calories: 0, protein: 0, carbs: 0, fat: 0 };
    expect(response.json()).toEqual({
      days: [
        { date: "2026-12-17", calories: 380, protein: 13, carbs: 68, fat: 6.5 },
        { date: "2026-12-18", ...zero },
        { date: "2026-12-19", ...zero },
        // 150 g of chicken (240 kcal, 46.5 g protein, 5.4 g fat) and 80 g of oats (304 kcal, 10.4 g protein, 54.4 g carbs, 5.2 g fat).
        { date: "2026-12-20", calories: 544, protein: expect.closeTo(56.9, 5), carbs: expect.closeTo(54.4, 5), fat: expect.closeTo(10.6, 5) },
        { date: "2026-12-21", ...zero },
        { date: "2026-12-22", ...zero },
        { date: "2026-12-23", calories: 320, protein: 62, carbs: 0, fat: expect.closeTo(7.2, 5) },
      ],
    });
  });

  it("leaves out another user's entries", async () => {
    const other = await signUp("other@example.com");
    await addEntry({ date: "2026-12-23", meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 }, other);

    const response = await getSummary("from=2026-12-23&to=2026-12-23");

    expect(response.json()).toEqual({ days: [{ date: "2026-12-23", calories: 0, protein: 0, carbs: 0, fat: 0 }] });
  });

  it("refuses dates that aren't ones, a `to` before `from`, or more than a year of days", async () => {
    for (const query of ["from=2026-12-17", "from=2026-12-17&to=yesterday", "from=2026-12-23&to=2026-12-17", "from=2025-01-01&to=2026-12-23"]) {
      const response = await getSummary(query);
      expect(response.statusCode, query).toBe(400);
      expect(response.json()).toEqual({ error: "invalid_range" });
    }
  });

  it("answers 401 without a session", async () => {
    const response = await app.inject({ method: "GET", url: "/summary?from=2026-12-17&to=2026-12-23" });

    expect(response.statusCode).toBe(401);
  });
});
