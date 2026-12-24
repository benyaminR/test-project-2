import type { Food, LogEntry } from "@plate/shared";
import { createBackend } from "../src/backend";
import { noNutrients } from "./support/fake-log-backend";

const chickenBreast: Food = {
  fdcId: 171477,
  name: "Chicken breast",
  brand: null,
  nutrientsPerGram: { ...noNutrients, calories: 1.6 },
  serving: null,
};

const loggedEntry: LogEntry = {
  id: 1,
  date: "2026-12-23",
  meal: "lunch",
  food: chickenBreast,
  unit: "grams",
  quantity: 150,
  grams: 150,
  nutrients: { ...noNutrients, calories: 240 },
  loggedAt: "2026-12-23T08:12:00.000Z",
};

describe("the backend module", () => {
  it("calls each route at its address and gives back the answer checked against its schema", async () => {
    const request = jest.fn(async () => loggedEntry);
    const backend = createBackend(request);

    const entry = await backend.addEntry({ date: "2026-12-23", meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 });

    expect(entry).toEqual(loggedEntry);
    expect(request).toHaveBeenCalledWith("/log/entries", {
      method: "POST",
      body: { date: "2026-12-23", meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 },
    });
  });

  it("fails when an answer isn't of the route's shape, so no screen gets it", async () => {
    const backend = createBackend(async () => ({ entry: "not an entry" }));

    await expect(backend.addEntry({ date: "2026-12-23", meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 })).rejects.toThrow();
    await expect(backend.getDayLog("2026-12-23")).rejects.toThrow();
    await expect(backend.getGoals()).rejects.toThrow();
  });
});
