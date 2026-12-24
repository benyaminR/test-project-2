import { existsSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("../../../", import.meta.url));

export interface Environment {
  port: number;
  // An absolute path, or ":memory:".
  databasePath: string;
  usdaApiKey: string | undefined;
}

// Reads the git-ignored `.env` at the repo root, then the process environment.
export function readEnvironment(): Environment {
  const envFile = resolve(repoRoot, ".env");
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile);
  }
  const databasePath = process.env.DATABASE_PATH || "apps/api/data/app.db";
  return {
    port: Number(process.env.PORT || 3000),
    databasePath:
      databasePath === ":memory:" || isAbsolute(databasePath) ? databasePath : resolve(repoRoot, databasePath),
    usdaApiKey: process.env.USDA_API_KEY || undefined,
  };
}
