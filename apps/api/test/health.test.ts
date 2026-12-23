import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { openDatabase } from "../src/database";
import type { UsdaClient } from "../src/usda-client";

const fakeUsdaClient: UsdaClient = { apiKey: undefined };

describe("GET /health", () => {
  let app: FastifyInstance;

  beforeEach(() => {
    app = buildApp({ database: openDatabase(":memory:"), usdaClient: fakeUsdaClient });
  });

  afterEach(async () => {
    await app.close();
  });

  it("answers that the server is ok", async () => {
    const response = await app.inject({ method: "GET", url: "/health" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok" });
  });
});
