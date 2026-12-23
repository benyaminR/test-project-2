import { rmSync } from "node:fs";
import { getLocalDate } from "@plate/shared";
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
// The log is dated from this machine's local date when the seed runs.
await seedTestData(app, getLocalDate(new Date()));
await app.close();
console.log(`Seeded the test accounts into ${databasePath}`);
