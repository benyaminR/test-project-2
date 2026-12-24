import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { DayLog, Food, MealLog } from "@plate/shared";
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

// 160 kcal, 31 g protein, 3.6 g fat and 74 mg sodium per 100 g; no serving.
const chickenBreast: Food = {
  fdcId: 171477,
  name: "Chicken breast, roasted",
  brand: null,
  nutrientsPerGram: { ...noNutrients, calories: 1.6, protein: 0.31, fat: 0.036, sodium: 0.74 },
  serving: null,
};

// 380 kcal per 100 g; a serving of 40 g (½ cup).
const oats: Food = {
  fdcId: 173904,
  name: "Oats",
  brand: "Quaker",
  nutrientsPerGram: { ...noNutrients, calories: 3.8, protein: 0.13, carbs: 0.68, fat: 0.065 },
  serving: { label: "½ cup", grams: 40 },
};

const date = "2026-12-23";

describe("log routes", () => {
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

  function getLog(day = date, as = headers) {
    return app.inject({ method: "GET", url: `/log?date=${day}`, headers: as });
  }

  function addEntry(payload: object, as = headers) {
    return app.inject({ method: "POST", url: "/log/entries", headers: as, payload });
  }

  function changeEntry(id: number, payload: object, as = headers) {
    return app.inject({ method: "PATCH", url: `/log/entries/${id}`, headers: as, payload });
  }

  function deleteEntry(id: number, as = headers) {
    return app.inject({ method: "DELETE", url: `/log/entries/${id}`, headers: as });
  }

  function findMeal(log: DayLog, meal: string): MealLog {
    const found = log.meals.find((each) => each.meal === meal);
    if (found === undefined) throw new Error(`The log has no ${meal}`);
    return found;
  }

  describe("POST /log/entries", () => {
    it("adds 150 g of a food to Lunch, under Lunch with its kcal, in the Lunch subtotal and the day's totals", async () => {
      const added = await addEntry({ date, meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 });

      expect(added.statusCode).toBe(201);
      expect(added.json()).toMatchObject({ date, meal: "lunch", grams: 150, nutrients: { calories: 240 } });

      const log = (await getLog()).json();
      const lunch = findMeal(log, "lunch");
      expect(lunch.entries).toHaveLength(1);
      expect(lunch.entries[0]).toMatchObject({ food: { name: "Chicken breast, roasted" }, grams: 150, nutrients: { calories: 240 } });
      expect(lunch.totals.calories).toBe(240);
      expect(log.totals.calories).toBe(240);
    });

    it("records when the entry was logged, from the backend's clock, and keeps it when the entry changes", async () => {
      await app.close();
      app = buildApp({ database: openDatabase(":memory:"), usdaClient: fakeUsdaClient(), now: () => new Date("2026-12-23T08:12:00.000Z") });
      headers = await signUp("tester@example.com");

      const added = (await addEntry({ date, meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 })).json();
      const changed = (await changeEntry(added.id, { meal: "dinner" })).json();

      expect(added.loggedAt).toBe("2026-12-23T08:12:00.000Z");
      expect(changed.loggedAt).toBe("2026-12-23T08:12:00.000Z");
      expect(findMeal((await getLog()).json(), "dinner").entries[0]?.loggedAt).toBe("2026-12-23T08:12:00.000Z");
    });

    it("keeps the entry's own copy of the nutrients under the shared names, calories included", async () => {
      await app.close();
      const database = openDatabase(":memory:");
      app = buildApp({ database, usdaClient: fakeUsdaClient() });
      headers = await signUp("tester@example.com");

      await addEntry({ date, meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 });

      const row = database.prepare<[], { nutrients_per_gram: string }>("SELECT nutrients_per_gram FROM log_entries").get();
      const stored = JSON.parse(row?.nutrients_per_gram ?? "{}");
      expect(stored.calories).toBe(1.6);
      expect(stored).not.toHaveProperty("kcal");
    });

    it("stores the grams of the serving × the quantity when added in servings", async () => {
      const added = await addEntry({ date, meal: "breakfast", food: oats, unit: "servings", quantity: 2 });

      expect(added.statusCode).toBe(201);
      expect(added.json()).toMatchObject({ unit: "servings", quantity: 2, grams: 80, nutrients: { calories: 304 } });
      expect(findMeal((await getLog()).json(), "breakfast").entries[0]).toMatchObject({ grams: 80, unit: "servings", quantity: 2 });
    });

    it("refuses servings of a food that has no serving", async () => {
      const added = await addEntry({ date, meal: "lunch", food: chickenBreast, unit: "servings", quantity: 1 });

      expect(added.statusCode).toBe(400);
      expect(added.json()).toEqual({ error: "invalid_entry" });
    });

    it.each([
      ["no amount", { date, meal: "lunch", food: chickenBreast, unit: "grams", quantity: 0 }],
      ["a meal that isn't one", { date, meal: "brunch", food: chickenBreast, unit: "grams", quantity: 100 }],
      ["a date that isn't one", { date: "2026-02-30", meal: "lunch", food: chickenBreast, unit: "grams", quantity: 100 }],
    ])("refuses %s", async (_, payload) => {
      expect((await addEntry(payload)).statusCode).toBe(400);
    });
  });

  describe("GET /log", () => {
    it("gives the four meals in order, empty, for a day with nothing logged", async () => {
      const response = await getLog();

      expect(response.statusCode).toBe(200);
      const log = response.json();
      expect(log.date).toBe(date);
      expect(log.meals.map((each: { meal: string }) => each.meal)).toEqual(["breakfast", "lunch", "dinner", "snacks"]);
      expect(log.meals.every((each: { entries: unknown[] }) => each.entries.length === 0)).toBe(true);
      expect(log.totals.calories).toBe(0);
    });

    it("gives only the entries of the day asked for", async () => {
      await addEntry({ date: "2026-12-22", meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 });

      expect((await getLog()).json().totals.calories).toBe(0);
      expect((await getLog("2026-12-22")).json().totals.calories).toBe(240);
    });

    it("adds up each meal and the day, with every nutrient", async () => {
      await addEntry({ date, meal: "breakfast", food: oats, unit: "grams", quantity: 80 });
      await addEntry({ date, meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 });
      await addEntry({ date, meal: "lunch", food: chickenBreast, unit: "grams", quantity: 50 });

      const log = (await getLog()).json();

      expect(findMeal(log, "breakfast").totals.calories).toBeCloseTo(304);
      expect(findMeal(log, "lunch").totals.calories).toBeCloseTo(320);
      expect(findMeal(log, "lunch").totals.sodium).toBeCloseTo(148);
      expect(log.totals.calories).toBeCloseTo(624);
      expect(log.totals.protein).toBeCloseTo(72.4);
    });

    it("refuses a date that isn't one", async () => {
      const response = await getLog("yesterday");

      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ error: "invalid_date" });
    });

    it("keeps an entry's nutrition from its own copy when USDA changes, without asking USDA", async () => {
      await app.close();
      // USDA now gives the chicken 200 kcal per 100 g instead of the 160 it had when logged.
      const askedFoods: number[] = [];
      const changedUsda = fakeUsdaClient({
        getFood: async (fdcId) => {
          askedFoods.push(fdcId);
          return {
            fdcId,
            description: chickenBreast.name,
            foodNutrients: [{ nutrient: { id: 1008 }, amount: 200 }],
            foodPortions: [],
          };
        },
      });
      app = buildApp({ database: openDatabase(":memory:"), usdaClient: changedUsda });
      headers = await signUp("tester@example.com");
      await addEntry({ date, meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 });

      const usdaNow = await app.inject({ method: "GET", url: `/foods/${chickenBreast.fdcId}`, headers });
      expect(usdaNow.json()).toMatchObject({ nutrientsPerGram: { calories: 2 } });
      askedFoods.length = 0;

      const log = (await getLog()).json();

      expect(findMeal(log, "lunch").entries[0]).toMatchObject({
        food: { fdcId: 171477, nutrientsPerGram: chickenBreast.nutrientsPerGram },
        nutrients: { calories: 240 },
      });
      expect(findMeal(log, "lunch").totals.calories).toBe(240);
      expect(askedFoods).toEqual([]);
    });
  });

  describe("PATCH /log/entries/:id", () => {
    it("changes the amount, and the meal's subtotal follows", async () => {
      const { id } = (await addEntry({ date, meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 })).json();

      const changed = await changeEntry(id, { unit: "grams", quantity: 200 });

      expect(changed.statusCode).toBe(200);
      expect(changed.json()).toMatchObject({ id, grams: 200, nutrients: { calories: 320 } });
      expect(findMeal((await getLog()).json(), "lunch").totals.calories).toBe(320);
    });

    it("moves the entry to another meal, out of the first one's subtotal", async () => {
      const { id } = (await addEntry({ date, meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 })).json();

      await changeEntry(id, { meal: "dinner" });

      const log = (await getLog()).json();
      expect(findMeal(log, "lunch").entries).toHaveLength(0);
      expect(findMeal(log, "lunch").totals.calories).toBe(0);
      expect(findMeal(log, "dinner").entries[0]).toMatchObject({ id, grams: 150 });
      expect(findMeal(log, "dinner").totals.calories).toBe(240);
    });

    it("switches the amount to servings, storing the serving's grams × the quantity", async () => {
      const { id } = (await addEntry({ date, meal: "breakfast", food: oats, unit: "grams", quantity: 100 })).json();

      const changed = await changeEntry(id, { unit: "servings", quantity: 1.5 });

      expect(changed.json()).toMatchObject({ unit: "servings", quantity: 1.5, grams: 60 });
    });

    it("refuses servings for an entry whose food has no serving", async () => {
      const { id } = (await addEntry({ date, meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 })).json();

      expect((await changeEntry(id, { unit: "servings", quantity: 1 })).statusCode).toBe(400);
    });

    it("answers 404 for an entry that doesn't exist", async () => {
      const response = await changeEntry(999, { meal: "dinner" });

      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({ error: "entry_not_found" });
    });
  });

  describe("DELETE /log/entries/:id", () => {
    it("removes the entry from its meal and the day", async () => {
      const { id } = (await addEntry({ date, meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 })).json();

      const response = await deleteEntry(id);

      expect(response.statusCode).toBe(204);
      const log = (await getLog()).json();
      expect(findMeal(log, "lunch").entries).toHaveLength(0);
      expect(log.totals.calories).toBe(0);
    });

    it("answers 404 for an entry that doesn't exist", async () => {
      expect((await deleteEntry(999)).statusCode).toBe(404);
    });
  });

  describe("another user's entries", () => {
    it("can't be read, changed or deleted", async () => {
      const { id } = (await addEntry({ date, meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 })).json();
      const other = await signUp("other@example.com");

      expect((await getLog(date, other)).json().totals.calories).toBe(0);
      const changed = await changeEntry(id, { meal: "dinner" }, other);
      expect(changed.statusCode).toBe(404);
      expect(changed.json()).toEqual({ error: "entry_not_found" });
      expect((await deleteEntry(id, other)).statusCode).toBe(404);

      expect(findMeal((await getLog()).json(), "lunch").entries[0]).toMatchObject({ id, grams: 150 });
    });
  });

  it("answers 401 without a session", async () => {
    expect((await app.inject({ method: "GET", url: `/log?date=${date}` })).statusCode).toBe(401);
    expect((await app.inject({ method: "POST", url: "/log/entries", payload: {} })).statusCode).toBe(401);
  });
});
