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
});
