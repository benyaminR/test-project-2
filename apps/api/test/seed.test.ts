import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { convertCmToFeetInches, convertKgToLb } from "@plate/shared";
import { buildApp } from "../src/app";
import { openDatabase } from "../src/database";
import { seedTestData } from "../src/seed";
import { fakeUsdaClient } from "./support/fake-usda-client";

const today = "2026-12-23";

describe("seedTestData", () => {
  let app: FastifyInstance;

  beforeEach(() => {
    app = buildApp({ database: openDatabase(":memory:"), usdaClient: fakeUsdaClient() });
  });

  afterEach(async () => {
    await app.close();
  });

  it.each([
    ["tester@example.com", "testpass123"],
    ["spare@example.com", "sparepass123"],
  ])("creates the test account %s", async (email, password) => {
    await seedTestData(app, today);

    const response = await app.inject({ method: "POST", url: "/auth/login", payload: { email, password } });

    expect(response.statusCode).toBe(200);
  });

  it("gives the main test account its profile and goals of 2046 kcal, 108 g protein, 276 g carbs, 57 g fat", async () => {
    const tokens = await seedTestData(app, today);
    const headers = { authorization: `Bearer ${tokens.get("tester@example.com")}` };

    const profile = await app.inject({ method: "GET", url: "/profile", headers });
    const goals = await app.inject({ method: "GET", url: "/goals", headers });

    expect(profile.json()).toEqual({
      sex: "female",
      age: 30,
      heightCm: 165,
      weightKg: 60,
      activityLevel: "moderate",
      weightGoal: "keep",
      units: "metric",
    });
    expect(goals.json()).toMatchObject({
      calories: { value: 2046, isOverridden: false },
      protein: { value: 108, isOverridden: false },
      carbs: { value: 276, isOverridden: false },
      fat: { value: 57, isOverridden: false },
    });
  });

  it("moves the main test account's goals to 2201 kcal and 126 g protein when its weight goes to 70 kg", async () => {
    const tokens = await seedTestData(app, today);
    const headers = { authorization: `Bearer ${tokens.get("tester@example.com")}` };
    const profile = (await app.inject({ method: "GET", url: "/profile", headers })).json();

    await app.inject({ method: "PUT", url: "/profile", headers, payload: { ...profile, weightKg: 70 } });
    const goals = await app.inject({ method: "GET", url: "/goals", headers });

    expect(goals.json()).toMatchObject({
      calories: { value: 2201, isOverridden: false },
      protein: { value: 126, isOverridden: false },
    });
  });

  it("keeps the main test account's height and weight when it switches to imperial: 5 ft 5 in and 132 lb", async () => {
    const tokens = await seedTestData(app, today);
    const headers = { authorization: `Bearer ${tokens.get("tester@example.com")}` };
    const profile = (await app.inject({ method: "GET", url: "/profile", headers })).json();

    await app.inject({ method: "PUT", url: "/profile", headers, payload: { ...profile, units: "imperial" } });
    const imperial = (await app.inject({ method: "GET", url: "/profile", headers })).json();

    expect(imperial).toMatchObject({ heightCm: 165, weightKg: 60, units: "imperial" });
    expect(convertCmToFeetInches(imperial.heightCm)).toEqual({ feet: 5, inches: 5 });
    expect(Math.round(convertKgToLb(imperial.weightKg))).toBe(132);
  });

  it("gives the spare account a profile", async () => {
    const tokens = await seedTestData(app, today);
    const headers = { authorization: `Bearer ${tokens.get("spare@example.com")}` };

    const profile = await app.inject({ method: "GET", url: "/profile", headers });

    expect(profile.statusCode).toBe(200);
  });

  it("logs Oats 80 g for Breakfast and Chicken breast 150 g for Lunch today: 544 kcal together", async () => {
    const tokens = await seedTestData(app, today);
    const headers = { authorization: `Bearer ${tokens.get("tester@example.com")}` };

    const log = (await app.inject({ method: "GET", url: `/log?date=${today}`, headers })).json();

    const [breakfast, lunch, dinner, snacks] = log.meals;
    expect(breakfast.entries).toHaveLength(1);
    expect(breakfast.entries[0]).toMatchObject({ food: { name: "Oats" }, grams: 80, nutrients: { calories: 304 } });
    expect(lunch.entries).toHaveLength(1);
    expect(lunch.entries[0]).toMatchObject({ food: { name: "Chicken breast" }, grams: 150, nutrients: { calories: 240 } });
    expect(dinner.entries).toHaveLength(0);
    expect(snacks.entries).toHaveLength(0);
    expect(log.totals.calories).toBeCloseTo(544);
  });

  it.each(["2026-12-22", "2026-12-21", "2026-12-20", "2026-12-19", "2026-12-18", "2026-12-17"])(
    "logs a few entries on %s, one of the 6 days before today",
    async (day) => {
      const tokens = await seedTestData(app, today);
      const headers = { authorization: `Bearer ${tokens.get("tester@example.com")}` };

      const log = (await app.inject({ method: "GET", url: `/log?date=${day}`, headers })).json();

      const entryCount = log.meals.reduce((count: number, meal: { entries: unknown[] }) => count + meal.entries.length, 0);
      expect(entryCount).toBeGreaterThanOrEqual(2);
      expect(log.totals.calories).toBeGreaterThan(0);
    },
  );

  it("logs nothing before those 7 days, and nothing for the spare account", async () => {
    const tokens = await seedTestData(app, today);
    const tester = { authorization: `Bearer ${tokens.get("tester@example.com")}` };
    const spare = { authorization: `Bearer ${tokens.get("spare@example.com")}` };

    const before = (await app.inject({ method: "GET", url: "/log?date=2026-12-16", headers: tester })).json();
    const spareToday = (await app.inject({ method: "GET", url: `/log?date=${today}`, headers: spare })).json();

    expect(before.totals.calories).toBe(0);
    expect(spareToday.totals.calories).toBe(0);
  });
});
