import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { type SummaryResponse, addDays, logDateSchema, nutrientsSchema, scaleNutrients } from "@plate/shared";
import { refuse } from "./auth";
import type { AppDatabase } from "./database";

// The most days one summary covers, so a request can't ask for an endless range.
const maxSummaryDays = 366;

const summaryQuerySchema = z.object({ from: logDateSchema, to: logDateSchema }).refine(({ from, to }) => from <= to);

interface SummaryEntryRow {
  date: string;
  nutrients_per_gram: string;
  grams: number;
}

// The calories and macros of the logged-in user per day, scoped to `request.userId`.
export function registerSummary(app: FastifyInstance, database: AppDatabase): void {
  const findRangeEntries = database.prepare<[number, string, string], SummaryEntryRow>(
    "SELECT date, nutrients_per_gram, grams FROM log_entries WHERE user_id = ? AND date BETWEEN ? AND ?",
  );

  app.get("/summary", async (request, reply) => {
    const query = summaryQuerySchema.safeParse(request.query);
    if (!query.success) return refuse(reply, 400, "invalid_range");
    const { from, to } = query.data;

    const dates = [from];
    while (dates[dates.length - 1] !== to) {
      if (dates.length === maxSummaryDays) return refuse(reply, 400, "invalid_range");
      dates.push(addDays(from, dates.length));
    }

    const days = new Map(dates.map((date) => [date, { date, calories: 0, protein: 0, carbs: 0, fat: 0 }]));
    for (const row of findRangeEntries.all(request.userId, from, to)) {
      const day = days.get(row.date);
      if (day === undefined) continue;
      const nutrients = scaleNutrients(nutrientsSchema.parse(JSON.parse(row.nutrients_per_gram)), row.grams);
      day.calories += nutrients.calories;
      day.protein += nutrients.protein;
      day.carbs += nutrients.carbs;
      day.fat += nutrients.fat;
    }
    const body: SummaryResponse = { days: [...days.values()] };
    return body;
  });
}
