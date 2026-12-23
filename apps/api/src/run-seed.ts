import { rmSync } from "node:fs";
import { buildApp } from "./app";
import { openDatabase } from "./database";
import { readEnvironment } from "./environment";
import { seedTestData } from "./seed";
import { createUsdaClient } from "./usda-client";

// `npm run seed -w apps/api`: resets the database at DATABASE_PATH and fills it with the test data.
const { databasePath } = readEnvironment();

if (databasePath !== ":memory:") {
  for (const suffix of ["", "-wal", "-shm"]) {
    rmSync(`${databasePath}${suffix}`, { force: true });
  }
}

const app = buildApp({ database: openDatabase(databasePath), usdaClient: createUsdaClient(undefined) });
await seedTestData(app);
await app.close();
console.log(`Seeded the test accounts into ${databasePath}`);
