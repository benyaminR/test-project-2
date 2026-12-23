import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import type { ErrorCode, ErrorResponse, Food, FoodSearchResponse } from "@plate/shared";
import type { UsdaClient } from "./usda-client";
import { convertUsdaFood, usdaFoodSchema, usdaSearchSchema } from "./usda-food";

const searchQuerySchema = z.object({ q: z.string().trim().min(1) });
const foodParamsSchema = z.object({ fdcId: z.string().regex(/^[1-9]\d{0,9}$/).transform(Number) });

function refuse(reply: FastifyReply, statusCode: number, error: ErrorCode) {
  const body: ErrorResponse = { error };
  return reply.code(statusCode).send(body);
}

// Food search and details, from USDA FoodData Central. Whatever goes wrong with USDA (an error,
// no answer within the client's timeout, an answer of another shape) answers 502.
export function registerFoods(app: FastifyInstance, usdaClient: UsdaClient): void {
  app.get("/foods/search", async (request, reply) => {
    const query = searchQuerySchema.safeParse(request.query);
    if (!query.success) return refuse(reply, 400, "missing_query");

    let found: z.infer<typeof usdaSearchSchema>;
    try {
      found = usdaSearchSchema.parse(await usdaClient.searchFoods(query.data.q));
    } catch (error) {
      request.log.warn({ err: error }, "USDA food search failed");
      return refuse(reply, 502, "food_search_unavailable");
    }
    const body: FoodSearchResponse = { foods: found.foods.map(convertUsdaFood) };
    return body;
  });

  app.get("/foods/:fdcId", async (request, reply) => {
    const params = foodParamsSchema.safeParse(request.params);
    if (!params.success) return refuse(reply, 404, "food_not_found");

    let usdaFood: z.infer<typeof usdaFoodSchema> | null;
    try {
      usdaFood = usdaFoodSchema.nullable().parse(await usdaClient.getFood(params.data.fdcId));
    } catch (error) {
      request.log.warn({ err: error }, "USDA food details failed");
      return refuse(reply, 502, "food_search_unavailable");
    }
    if (usdaFood === null) return refuse(reply, 404, "food_not_found");
    const body: Food = convertUsdaFood(usdaFood);
    return body;
  });
}
