import { existsSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildApp } from "./app";
import { openDatabase } from "./database";
import { createUsdaClient } from "./usda-client";

const repoRoot = fileURLToPath(new URL("../../../", import.meta.url));

const envFile = resolve(repoRoot, ".env");
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const port = Number(process.env.PORT || 3000);
const databasePath = process.env.DATABASE_PATH || "apps/api/data/app.db";

const app = buildApp({
  database: openDatabase(
    databasePath === ":memory:" || isAbsolute(databasePath) ? databasePath : resolve(repoRoot, databasePath),
  ),
  usdaClient: createUsdaClient(process.env.USDA_API_KEY || undefined),
});

app.listen({ port, host: "0.0.0.0" }).then(
  (address) => console.log(`Backend listening on ${address}`),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
