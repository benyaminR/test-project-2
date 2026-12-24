import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  type DayLog,
  type EntryUnit,
  type LogEntry,
  type Meal,
  type RecentFoodsResponse,
  calculateEntryGrams,
  logDateSchema,
  logEntryChangeSchema,
  mealSchema,
  newLogEntrySchema,
  nutrientsSchema,
  scaleNutrients,
  sumNutrients,
} from "@plate/shared";
import { refuse } from "./auth";
import type { AppDatabase } from "./database";

interface LogEntryRow {
  id: number;
  date: string;
  meal: Meal;
  fdc_id: number;
  name: string;
  brand: string | null;
  nutrients_per_gram: string;
  serving_label: string | null;
  serving_grams: number | null;
  grams: number;
  unit: EntryUnit;
  quantity: number;
  logged_at: string;
}

// How many different foods `GET /recent-foods` gives.
const recentFoodsLimit = 20;

const logQuerySchema = z.object({ date: logDateSchema });
const entryParamsSchema = z.object({ id: z.string().regex(/^[1-9]\d{0,15}$/).transform(Number) });

function parseLogEntryRow(row: LogEntryRow): LogEntry {
  const nutrientsPerGram = nutrientsSchema.parse(JSON.parse(row.nutrients_per_gram));
  const serving =
    row.serving_label === null || row.serving_grams === null ? null : { label: row.serving_label, grams: row.serving_grams };
  return {
    id: row.id,
    date: row.date,
    meal: row.meal,
    food: { fdcId: row.fdc_id, name: row.name, brand: row.brand, nutrientsPerGram, serving },
    unit: row.unit,
    quantity: row.quantity,
    grams: row.grams,
    nutrients: scaleNutrients(nutrientsPerGram, row.grams),
    loggedAt: row.logged_at,
  };
}

// The day's log of the logged-in user. Every query is scoped to `request.userId`, so another
// user's entries are never found.
export function registerLog(app: FastifyInstance, database: AppDatabase, now: () => Date): void {
  const entryColumns =
    "id, date, meal, fdc_id, name, brand, nutrients_per_gram, serving_label, serving_grams, grams, unit, quantity, logged_at";
  const findDayEntries = database.prepare<[number, string], LogEntryRow>(
    `SELECT ${entryColumns} FROM log_entries WHERE user_id = ? AND date = ? ORDER BY id`,
  );
  const findEntry = database.prepare<[number, number], LogEntryRow>(
    `SELECT ${entryColumns} FROM log_entries WHERE id = ? AND user_id = ?`,
  );
  const insertEntry = database.prepare<
    [number, string, string, number, string, string | null, string, string | null, number | null, number, string, number, string],
    unknown
  >(
    `INSERT INTO log_entries
       (user_id, date, meal, fdc_id, name, brand, nutrients_per_gram, serving_label, serving_grams, grams, unit, quantity, logged_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const updateEntry = database.prepare<[string, number, string, number, number, number], unknown>(
    "UPDATE log_entries SET meal = ?, grams = ?, unit = ?, quantity = ? WHERE id = ? AND user_id = ?",
  );
  // The last entry of each different food, newest first: a later entry has a higher id.
  const findRecentEntries = database.prepare<[number, number, number], LogEntryRow>(
    `SELECT ${entryColumns} FROM log_entries
     WHERE id IN (SELECT MAX(id) FROM log_entries WHERE user_id = ? GROUP BY fdc_id)
       AND user_id = ?
     ORDER BY id DESC
     LIMIT ?`,
  );
  const deleteEntry = database.prepare<[number, number], unknown>("DELETE FROM log_entries WHERE id = ? AND user_id = ?");

  app.get("/log", async (request, reply) => {
    const query = logQuerySchema.safeParse(request.query);
    if (!query.success) return refuse(reply, 400, "invalid_date");
    const entries = findDayEntries.all(request.userId, query.data.date).map(parseLogEntryRow);
    const meals = mealSchema.options.map((meal) => {
      const mealEntries = entries.filter((entry) => entry.meal === meal);
      return { meal, entries: mealEntries, totals: sumNutrients(mealEntries.map((entry) => entry.nutrients)) };
    });
    const body: DayLog = { date: query.data.date, meals, totals: sumNutrients(entries.map((entry) => entry.nutrients)) };
    return body;
  });

  app.get("/recent-foods", async (request) => {
    const foods = findRecentEntries
      .all(request.userId, request.userId, recentFoodsLimit)
      .map(parseLogEntryRow)
      .map(({ food, unit, quantity, grams }) => ({ food, unit, quantity, grams }));
    const body: RecentFoodsResponse = { foods };
    return body;
  });

  app.post("/log/entries", async (request, reply) => {
    const parsed = newLogEntrySchema.safeParse(request.body);
    if (!parsed.success) return refuse(reply, 400, "invalid_entry");
    const { date, meal, food, unit, quantity } = parsed.data;
    const grams = calculateEntryGrams(unit, quantity, food.serving);
    if (grams === null) return refuse(reply, 400, "invalid_entry");

    const { lastInsertRowid } = insertEntry.run(
      request.userId,
      date,
      meal,
      food.fdcId,
      food.name,
      food.brand,
      JSON.stringify(food.nutrientsPerGram),
      food.serving?.label ?? null,
      food.serving?.grams ?? null,
      grams,
      unit,
      quantity,
      now().toISOString(),
    );
    const entry = findEntry.get(Number(lastInsertRowid), request.userId);
    if (entry === undefined) throw new Error("The entry just added was not found");
    return reply.code(201).send(parseLogEntryRow(entry));
  });

  app.patch("/log/entries/:id", async (request, reply) => {
    const params = entryParamsSchema.safeParse(request.params);
    const found = params.success ? findEntry.get(params.data.id, request.userId) : undefined;
    if (found === undefined) return refuse(reply, 404, "entry_not_found");
    const parsed = logEntryChangeSchema.safeParse(request.body);
    if (!parsed.success) return refuse(reply, 400, "invalid_entry");

    const entry = parseLogEntryRow(found);
    const { meal = entry.meal, unit = entry.unit, quantity = entry.quantity } = parsed.data;
    const grams = calculateEntryGrams(unit, quantity, entry.food.serving);
    if (grams === null) return refuse(reply, 400, "invalid_entry");
    updateEntry.run(meal, grams, unit, quantity, entry.id, request.userId);
    const changed = findEntry.get(entry.id, request.userId);
    return changed === undefined ? refuse(reply, 404, "entry_not_found") : parseLogEntryRow(changed);
  });

  app.delete("/log/entries/:id", async (request, reply) => {
    const params = entryParamsSchema.safeParse(request.params);
    const { changes } = params.success ? deleteEntry.run(params.data.id, request.userId) : { changes: 0 };
    if (changes === 0) return refuse(reply, 404, "entry_not_found");
    return reply.code(204).send();
  });
}
