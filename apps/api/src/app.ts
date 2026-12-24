import Fastify, { type FastifyInstance } from "fastify";
import { type HealthResponse, healthResponseSchema } from "@plate/shared";
import { registerAuth } from "./auth";
import type { AppDatabase } from "./database";
import { registerProfile } from "./profile";
import { registerFoods } from "./foods";
import { registerLog } from "./log";
import { registerSummary } from "./summary";
import type { UsdaClient } from "./usda-client";

export interface AppDependencies {
  database: AppDatabase;
  usdaClient: UsdaClient;
  // The clock entries are logged by; the real one unless a test fakes it.
  now?: () => Date;
}

export function buildApp({ database, usdaClient, now = () => new Date() }: AppDependencies): FastifyInstance {
  const app = Fastify();

  app.addHook("onClose", async () => {
    database.close();
  });

  registerAuth(app, database);
  registerProfile(app, database);
  registerFoods(app, usdaClient);
  registerLog(app, database, now);
  registerSummary(app, database);

  app.get("/health", async (): Promise<HealthResponse> => healthResponseSchema.parse({ status: "ok" }));

  return app;
}
