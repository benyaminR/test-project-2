import { buildApp } from "./app";
import { openDatabase } from "./database";
import { readEnvironment } from "./environment";
import { createUsdaClient } from "./usda-client";

const { port, databasePath, usdaApiKey } = readEnvironment();

const app = buildApp({
  database: openDatabase(databasePath),
  usdaClient: createUsdaClient(usdaApiKey),
});

app.listen({ port, host: "0.0.0.0" }).then(
  (address) => console.log(`Backend listening on ${address}`),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
