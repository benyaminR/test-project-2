import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { openDatabase } from "../src/database";
import { type UsdaClient, createUsdaClient } from "../src/usda-client";
import { fakeUsdaClient } from "./support/fake-usda-client";

// Responses recorded from USDA FoodData Central for "banana": one Branded, one SR Legacy and
// one Foundation food.
function readRecorded(name: string): Record<string, unknown> {
  return JSON.parse(readFileSync(new URL(`./fixtures/usda/${name}.json`, import.meta.url), "utf8"));
}

const recordedSearch = readRecorded("search-banana");
const recordedBranded = readRecorded("food-2012128");
const recordedSrLegacy = readRecorded("food-173944");
const recordedFoundation = readRecorded("food-1105073");

const recordedFoods = new Map([
  [2012128, recordedBranded],
  [173944, recordedSrLegacy],
  [1105073, recordedFoundation],
]);

const noMicronutrients = {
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

// Per gram: the label's per-100 g amounts divided by 100. Grams for the macros, fiber, sugar and
// saturated fat; mg for the minerals, vitamins C and E; µg for vitamins A, D, K, B12 and folate.
const brandedPerGram = {
  ...noMicronutrients,
  kcal: 3.12,
  protein: 0.125,
  carbs: 0.4062,
  fat: 0.0625,
  fiber: 0.062,
  sugar: 0.0625,
  sodium: 5.94,
  calcium: 1.25,
  iron: 0.0112,
  vitaminC: 0.15,
};

const srLegacyPerGram = {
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

const foundationPerGram = {
  ...noMicronutrients,
  kcal: 0.85,
  protein: 0.0073,
  carbs: 0.201,
  fat: 0.0022,
  fiber: 0.017,
  sugar: 0.158,
  vitaminA: 0.01,
  vitaminC: 0.097,
  vitaminK: 0.002,
};

// USDA's search lists some amounts with fewer decimals than the food's details.
const brandedPerGramInSearch = { ...brandedPerGram, carbs: 0.406 };
const srLegacyPerGramInSearch = { ...srLegacyPerGram, carbs: 0.228, sugar: 0.122 };

function matchCloseTo(nutrients: Record<string, number>) {
  return Object.fromEntries(Object.entries(nutrients).map(([key, value]) => [key, expect.closeTo(value, 6)]));
}

describe("food routes", () => {
  let app: FastifyInstance;

  async function startApp(usdaClient: UsdaClient): Promise<Record<string, string>> {
    app = buildApp({ database: openDatabase(":memory:"), usdaClient });
    const signup = await app.inject({
      method: "POST",
      url: "/auth/signup",
      payload: { email: "tester@example.com", password: "testpass123" },
    });
    return { authorization: `Bearer ${signup.json().token}` };
  }

  afterEach(async () => {
    await app.close();
  });

  const recordedUsda = fakeUsdaClient({
    searchFoods: async () => recordedSearch,
    getFood: async (fdcId) => recordedFoods.get(fdcId) ?? null,
  });

  describe("GET /foods/search", () => {
    it("asks USDA for the query and answers its foods in one shape", async () => {
      const queries: string[] = [];
      const headers = await startApp(
        fakeUsdaClient({
          searchFoods: async (query) => {
            queries.push(query);
            return recordedSearch;
          },
        }),
      );

      const response = await app.inject({ method: "GET", url: "/foods/search?q=banana", headers });

      expect(response.statusCode).toBe(200);
      expect(queries).toEqual(["banana"]);
      expect(response.json()).toEqual({
        foods: [
          {
            fdcId: 2012128,
            name: "BANANA",
            brand: "BETTER'N PEANUT BUTTER",
            nutrientsPerGram: matchCloseTo(brandedPerGramInSearch),
            serving: { label: "2 Tbsp", grams: 32 },
          },
          {
            fdcId: 173944,
            name: "Bananas, raw",
            brand: null,
            nutrientsPerGram: matchCloseTo(srLegacyPerGramInSearch),
            serving: null,
          },
          {
            fdcId: 1105073,
            name: "Bananas, overripe, raw",
            brand: null,
            nutrientsPerGram: matchCloseTo(foundationPerGram),
            serving: null,
          },
        ],
      });
    });

    it("trims the query", async () => {
      const queries: string[] = [];
      const headers = await startApp(
        fakeUsdaClient({
          searchFoods: async (query) => {
            queries.push(query);
            return recordedSearch;
          },
        }),
      );

      await app.inject({ method: "GET", url: "/foods/search?q=%20greek%20yogurt%20", headers });

      expect(queries).toEqual(["greek yogurt"]);
    });

    it("answers an empty list when nothing matches", async () => {
      const headers = await startApp(fakeUsdaClient({ searchFoods: async () => ({ totalHits: 0, foods: [] }) }));

      const response = await app.inject({ method: "GET", url: "/foods/search?q=zzzz", headers });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ foods: [] });
    });

    it.each(["/foods/search", "/foods/search?q=", "/foods/search?q=%20%20"])(
      "refuses %s without a query, and does not ask USDA",
      async (url) => {
        const headers = await startApp(fakeUsdaClient());

        const response = await app.inject({ method: "GET", url, headers });

        expect(response.statusCode).toBe(400);
        expect(response.json()).toEqual({ error: "missing_query" });
      },
    );

    it("answers 502 when USDA fails", async () => {
      const headers = await startApp(
        fakeUsdaClient({
          searchFoods: async () => {
            throw new Error("USDA answered 500");
          },
        }),
      );

      const response = await app.inject({ method: "GET", url: "/foods/search?q=banana", headers });

      expect(response.statusCode).toBe(502);
      expect(response.json()).toEqual({ error: "food_search_unavailable" });
    });

    it("answers 502 when USDA answers something that is not a search result", async () => {
      const headers = await startApp(fakeUsdaClient({ searchFoods: async () => ({ message: "Oops" }) }));

      const response = await app.inject({ method: "GET", url: "/foods/search?q=banana", headers });

      expect(response.statusCode).toBe(502);
      expect(response.json()).toEqual({ error: "food_search_unavailable" });
    });

    it("needs a session", async () => {
      await startApp(recordedUsda);

      const response = await app.inject({ method: "GET", url: "/foods/search?q=banana" });

      expect(response.statusCode).toBe(401);
    });
  });

  describe("GET /foods/:fdcId", () => {
    it("answers a Branded food with its label serving", async () => {
      const headers = await startApp(recordedUsda);

      const response = await app.inject({ method: "GET", url: "/foods/2012128", headers });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        fdcId: 2012128,
        name: "BANANA",
        brand: "BETTER'N PEANUT BUTTER",
        nutrientsPerGram: matchCloseTo(brandedPerGram),
        serving: { label: "2 Tbsp", grams: 32 },
      });
    });

    it("answers an SR Legacy food with its first portion as the serving", async () => {
      const headers = await startApp(recordedUsda);

      const response = await app.inject({ method: "GET", url: "/foods/173944", headers });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        fdcId: 173944,
        name: "Bananas, raw",
        brand: null,
        nutrientsPerGram: matchCloseTo(srLegacyPerGram),
        serving: { label: "1 NLEA serving", grams: 126 },
      });
    });

    it("answers a Foundation food, with 0 for the nutrients USDA does not list", async () => {
      const headers = await startApp(recordedUsda);

      const response = await app.inject({ method: "GET", url: "/foods/1105073", headers });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        fdcId: 1105073,
        name: "Bananas, overripe, raw",
        brand: null,
        nutrientsPerGram: matchCloseTo(foundationPerGram),
        serving: { label: "1 Banana Peeled", grams: 110 },
      });
    });

    it("counts a Branded serving in ml as grams", async () => {
      const headers = await startApp(
        fakeUsdaClient({
          getFood: async () => ({
            ...recordedBranded,
            servingSize: 240,
            servingSizeUnit: "ml",
            householdServingFullText: "1 cup",
          }),
        }),
      );

      const response = await app.inject({ method: "GET", url: "/foods/2012128", headers });

      expect(response.json().serving).toEqual({ label: "1 cup", grams: 240 });
    });

    it("names a Branded serving by its size when USDA gives no household text", async () => {
      const withoutHouseholdText = { ...recordedBranded };
      delete withoutHouseholdText.householdServingFullText;
      const headers = await startApp(fakeUsdaClient({ getFood: async () => withoutHouseholdText }));

      const response = await app.inject({ method: "GET", url: "/foods/2012128", headers });

      expect(response.json().serving).toEqual({ label: "32 g", grams: 32 });
    });

    it("gives no serving for a Branded serving in another unit, without portions", async () => {
      const headers = await startApp(
        fakeUsdaClient({
          getFood: async () => ({ ...recordedBranded, servingSize: 1, servingSizeUnit: "oz", foodPortions: [] }),
        }),
      );

      const response = await app.inject({ method: "GET", url: "/foods/2012128", headers });

      expect(response.json().serving).toBeNull();
    });

    it("skips portions without a gram weight", async () => {
      const headers = await startApp(
        fakeUsdaClient({
          getFood: async () => ({
            ...recordedSrLegacy,
            foodPortions: [
              { id: 1, amount: 1, modifier: "pinch", measureUnit: { name: "undetermined" } },
              { id: 2, gramWeight: 0, amount: 1, modifier: "dash", measureUnit: { name: "undetermined" } },
              { id: 3, gramWeight: 240, amount: 1, modifier: "", measureUnit: { name: "cup" } },
            ],
          }),
        }),
      );

      const response = await app.inject({ method: "GET", url: "/foods/173944", headers });

      expect(response.json().serving).toEqual({ label: "1 cup", grams: 240 });
    });

    it("answers 404 for a food USDA does not have", async () => {
      const headers = await startApp(recordedUsda);

      const response = await app.inject({ method: "GET", url: "/foods/999999999", headers });

      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({ error: "food_not_found" });
    });

    it("answers 404 for an id that is not one, and does not ask USDA", async () => {
      const headers = await startApp(fakeUsdaClient());

      const response = await app.inject({ method: "GET", url: "/foods/banana", headers });

      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({ error: "food_not_found" });
    });

    it("answers 502 when USDA fails", async () => {
      const headers = await startApp(
        fakeUsdaClient({
          getFood: async () => {
            throw new Error("USDA answered 503");
          },
        }),
      );

      const response = await app.inject({ method: "GET", url: "/foods/173944", headers });

      expect(response.statusCode).toBe(502);
      expect(response.json()).toEqual({ error: "food_search_unavailable" });
    });

    it("needs a session", async () => {
      await startApp(recordedUsda);

      const response = await app.inject({ method: "GET", url: "/foods/173944" });

      expect(response.statusCode).toBe(401);
    });
  });

  // The real client, with `fetch` replaced: no test reaches USDA.
  describe("the USDA client", () => {
    interface SentRequest {
      url: URL;
      headers: Headers;
    }

    function fakeUsdaFetch(answer: (request: SentRequest, signal: AbortSignal | undefined) => Promise<Response>) {
      const sent: SentRequest[] = [];
      const fetch = async (input: string | URL | Request, init?: RequestInit) => {
        const request = { url: new URL(String(input)), headers: new Headers(init?.headers) };
        sent.push(request);
        return answer(request, init?.signal ?? undefined);
      };
      return { fetch: fetch as typeof globalThis.fetch, sent };
    }

    it("searches Foundation, SR Legacy and Branded foods, first 25, with the key in a header", async () => {
      const usda = fakeUsdaFetch(async () => Response.json(recordedSearch));
      const headers = await startApp(createUsdaClient("secret-usda-key", { fetch: usda.fetch }));

      const response = await app.inject({ method: "GET", url: "/foods/search?q=banana", headers });

      expect(response.statusCode).toBe(200);
      expect(response.json().foods).toHaveLength(3);
      const [request] = usda.sent;
      expect(`${request?.url.origin}${request?.url.pathname}`).toBe("https://api.nal.usda.gov/fdc/v1/foods/search");
      expect(Object.fromEntries(request?.url.searchParams ?? [])).toEqual({
        query: "banana",
        dataType: "Foundation,SR Legacy,Branded",
        pageSize: "25",
      });
      expect(request?.headers.get("x-api-key")).toBe("secret-usda-key");
      expect(response.body).not.toContain("secret-usda-key");
    });

    it("fetches one food by its id", async () => {
      const usda = fakeUsdaFetch(async () => Response.json(recordedSrLegacy));
      const headers = await startApp(createUsdaClient("secret-usda-key", { fetch: usda.fetch }));

      const response = await app.inject({ method: "GET", url: "/foods/173944", headers });

      expect(response.statusCode).toBe(200);
      expect(response.json().name).toBe("Bananas, raw");
      expect(usda.sent[0]?.url.href).toBe("https://api.nal.usda.gov/fdc/v1/food/173944");
    });

    it("answers 404 when USDA answers 404 for a food", async () => {
      const usda = fakeUsdaFetch(async () => new Response("Not found", { status: 404 }));
      const headers = await startApp(createUsdaClient("secret-usda-key", { fetch: usda.fetch }));

      const response = await app.inject({ method: "GET", url: "/foods/999999999", headers });

      expect(response.statusCode).toBe(404);
    });

    it.each([403, 429, 500])("answers 502 when USDA answers %i", async (status) => {
      const usda = fakeUsdaFetch(async () => new Response("{}", { status }));
      const headers = await startApp(createUsdaClient("secret-usda-key", { fetch: usda.fetch }));

      const response = await app.inject({ method: "GET", url: "/foods/search?q=banana", headers });

      expect(response.statusCode).toBe(502);
      expect(response.json()).toEqual({ error: "food_search_unavailable" });
    });

    it("answers 502 when USDA cannot be reached", async () => {
      const usda = fakeUsdaFetch(async () => {
        throw new TypeError("fetch failed");
      });
      const headers = await startApp(createUsdaClient("secret-usda-key", { fetch: usda.fetch }));

      const response = await app.inject({ method: "GET", url: "/foods/search?q=banana", headers });

      expect(response.statusCode).toBe(502);
    });

    it("gives up and answers 502 when USDA does not answer in time", async () => {
      // Never answers; only the client's timeout ends the request.
      const usda = fakeUsdaFetch(
        (_request, signal) =>
          new Promise((_resolve, reject) => {
            signal?.addEventListener("abort", () => reject(signal.reason));
          }),
      );
      const headers = await startApp(createUsdaClient("secret-usda-key", { fetch: usda.fetch, timeoutMs: 20 }));

      const response = await app.inject({ method: "GET", url: "/foods/search?q=banana", headers });

      expect(response.statusCode).toBe(502);
      expect(response.json()).toEqual({ error: "food_search_unavailable" });
    });

    it("answers 502 without calling USDA when no key is set", async () => {
      const usda = fakeUsdaFetch(async () => Response.json(recordedSearch));
      const headers = await startApp(createUsdaClient(undefined, { fetch: usda.fetch }));

      const response = await app.inject({ method: "GET", url: "/foods/search?q=banana", headers });

      expect(response.statusCode).toBe(502);
      expect(usda.sent).toEqual([]);
    });
  });
});
