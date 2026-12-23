import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { openDatabase } from "../src/database";
import { seedTestData } from "../src/seed";
import type { UsdaClient } from "../src/usda-client";

const fakeUsdaClient: UsdaClient = { apiKey: undefined };

describe("seedTestData", () => {
  let app: FastifyInstance;

  beforeEach(() => {
    app = buildApp({ database: openDatabase(":memory:"), usdaClient: fakeUsdaClient });
  });

  afterEach(async () => {
    await app.close();
  });

  it.each([
    ["tester@example.com", "testpass123"],
    ["spare@example.com", "sparepass123"],
  ])("creates the test account %s", async (email, password) => {
    await seedTestData(app);

    const response = await app.inject({ method: "POST", url: "/auth/login", payload: { email, password } });

    expect(response.statusCode).toBe(200);
  });

  it("gives the main test account its profile and goals of 2046 kcal, 108 g protein, 276 g carbs, 57 g fat", async () => {
    const tokens = await seedTestData(app);
    const headers = { authorization: `Bearer ${tokens.get("tester@example.com")}` };

    const profile = await app.inject({ method: "GET", url: "/profile", headers });
    const goals = await app.inject({ method: "GET", url: "/goals", headers });

    expect(profile.json()).toEqual({
      sex: "female",
      age: 30,
      heightCm: 165,
      weightKg: 60,
      activityLevel: "moderate",
      goal: "keep",
      units: "metric",
    });
    expect(goals.json()).toMatchObject({
      calories: { value: 2046, isOverridden: false },
      protein: { value: 108, isOverridden: false },
      carbs: { value: 276, isOverridden: false },
      fat: { value: 57, isOverridden: false },
    });
  });

  it("gives the spare account a profile", async () => {
    const tokens = await seedTestData(app);
    const headers = { authorization: `Bearer ${tokens.get("spare@example.com")}` };

    const profile = await app.inject({ method: "GET", url: "/profile", headers });

    expect(profile.statusCode).toBe(200);
  });
});
