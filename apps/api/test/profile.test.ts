import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { openDatabase } from "../src/database";
import type { UsdaClient } from "../src/usda-client";

const fakeUsdaClient: UsdaClient = { apiKey: undefined };

const testerProfile = {
  sex: "female",
  age: 30,
  heightCm: 165,
  weightKg: 60,
  activityLevel: "moderate",
  goal: "keep",
  units: "metric",
};

const noOverrides = { calories: null, protein: null, carbs: null, fat: null };

describe("profile and goals routes", () => {
  let app: FastifyInstance;
  let headers: { authorization: string };

  beforeEach(async () => {
    app = buildApp({ database: openDatabase(":memory:"), usdaClient: fakeUsdaClient });
    headers = await signUp("tester@example.com");
  });

  afterEach(async () => {
    await app.close();
  });

  async function signUp(email: string) {
    const response = await app.inject({ method: "POST", url: "/auth/signup", payload: { email, password: "testpass123" } });
    return { authorization: `Bearer ${response.json().token}` };
  }

  function getProfile(as = headers) {
    return app.inject({ method: "GET", url: "/profile", headers: as });
  }

  function putProfile(payload: unknown, as = headers) {
    return app.inject({ method: "PUT", url: "/profile", headers: as, payload: payload as object });
  }

  function getGoals(as = headers) {
    return app.inject({ method: "GET", url: "/goals", headers: as });
  }

  function putGoals(payload: unknown, as = headers) {
    return app.inject({ method: "PUT", url: "/goals", headers: as, payload: payload as object });
  }

  describe("GET /profile", () => {
    it("answers 404 for a new account", async () => {
      const response = await getProfile();

      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({ error: "no_profile" });
    });

    it("answers the profile once it is set", async () => {
      await putProfile(testerProfile);

      const response = await getProfile();

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual(testerProfile);
    });

    it("answers only the caller's own profile", async () => {
      await putProfile(testerProfile);
      const other = await signUp("other@example.com");

      expect((await getProfile(other)).statusCode).toBe(404);
    });
  });

  describe("PUT /profile", () => {
    it("saves the profile and answers it", async () => {
      const response = await putProfile(testerProfile);

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual(testerProfile);
    });

    it("replaces the profile on a second save", async () => {
      await putProfile(testerProfile);
      await putProfile({ ...testerProfile, weightKg: 63.5, units: "imperial" });

      expect((await getProfile()).json()).toEqual({ ...testerProfile, weightKg: 63.5, units: "imperial" });
    });

    it.each([
      ["an age under 18", { ...testerProfile, age: 17 }],
      ["an age over 99", { ...testerProfile, age: 100 }],
      ["a missing field", { ...testerProfile, sex: undefined }],
    ])("refuses %s and keeps nothing", async (_, payload) => {
      const response = await putProfile(payload);

      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ error: "invalid_profile" });
      expect((await getProfile()).statusCode).toBe(404);
    });
  });

  describe("GET /goals", () => {
    it("answers 404 while there is no profile", async () => {
      const response = await getGoals();

      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({ error: "no_profile" });
    });

    it("answers the calculated targets, none overridden", async () => {
      await putProfile(testerProfile);

      const response = await getGoals();

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        calories: { value: 2046, calculated: 2046, isOverridden: false },
        protein: { value: 108, calculated: 108, isOverridden: false },
        carbs: { value: 276, calculated: 276, isOverridden: false },
        fat: { value: 57, calculated: 57, isOverridden: false },
      });
    });

    it("keeps the calorie floor", async () => {
      await putProfile({ ...testerProfile, age: 80, heightCm: 150, weightKg: 45, activityLevel: "sedentary", goal: "lose" });

      expect((await getGoals()).json().calories.value).toBe(1200);
    });
  });

  describe("PUT /goals", () => {
    beforeEach(async () => {
      await putProfile(testerProfile);
    });

    it("overrides a target and answers the goals", async () => {
      const response = await putGoals({ ...noOverrides, protein: 120 });

      expect(response.statusCode).toBe(200);
      expect(response.json().protein).toEqual({ value: 120, calculated: 108, isOverridden: true });
      expect((await getGoals()).json().protein).toEqual({ value: 120, calculated: 108, isOverridden: true });
    });

    it("works the calculated fat and carbs out from an overridden calorie target", async () => {
      await putGoals({ ...noOverrides, calories: 2500 });

      const goals = (await getGoals()).json();
      expect(goals.calories).toEqual({ value: 2500, calculated: 2046, isOverridden: true });
      expect(goals.fat.value).toBe(69);
      expect(goals.carbs.value).toBe(361);
    });

    it("brings a target back to the calculated one with null", async () => {
      await putGoals({ ...noOverrides, calories: 2500 });

      await putGoals(noOverrides);

      expect((await getGoals()).json().calories).toEqual({ value: 2046, calculated: 2046, isOverridden: false });
    });

    it("updates every target not overridden when the weight changes, and leaves the overridden ones as set", async () => {
      await putGoals({ ...noOverrides, protein: 120 });

      await putProfile({ ...testerProfile, weightKg: 70 });

      const goals = (await getGoals()).json();
      expect(goals.calories.value).toBe(2201);
      expect(goals.fat.value).toBe(61);
      expect(goals.protein).toEqual({ value: 120, calculated: 126, isOverridden: true });
    });

    it("refuses a target that is not a whole number", async () => {
      const response = await putGoals({ ...noOverrides, calories: "lots" });

      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ error: "invalid_goals" });
    });

    it("answers 404 while there is no profile", async () => {
      const other = await signUp("other@example.com");

      expect((await putGoals(noOverrides, other)).statusCode).toBe(404);
    });
  });
});
