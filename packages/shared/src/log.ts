import { z } from "zod";
import { type Nutrients, type Serving, foodSchema, nutrientKeys, nutrientsSchema } from "./food";
import { mealSchema } from "./meal";

// A day of the log: the device's local calendar date, as YYYY-MM-DD.
export const logDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((date) => {
    const parsed = new Date(`${date}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date);
  });

export type LogDate = z.infer<typeof logDateSchema>;

// How an entry's amount was entered: a weight (grams, shown in ounces in imperial units) or servings.
export const entryUnitSchema = z.enum(["grams", "servings"]);

export type EntryUnit = z.infer<typeof entryUnitSchema>;

// The body of `POST /log/entries`: the food with its nutrition, which the entry keeps a copy of.
export const newLogEntrySchema = z.object({
  date: logDateSchema,
  meal: mealSchema,
  food: foodSchema,
  unit: entryUnitSchema,
  quantity: z.number().positive(),
});

export type NewLogEntry = z.infer<typeof newLogEntrySchema>;

// The body of `PATCH /log/entries/:id`: what changes, the rest staying as it is.
export const logEntryChangeSchema = z.object({
  meal: mealSchema.optional(),
  unit: entryUnitSchema.optional(),
  quantity: z.number().positive().optional(),
});

export type LogEntryChange = z.infer<typeof logEntryChangeSchema>;

// A logged food: its own copy of the food, how much was eaten, and the nutrients of that amount.
export const logEntrySchema = z.object({
  id: z.number().int().positive(),
  date: logDateSchema,
  meal: mealSchema,
  food: foodSchema,
  unit: entryUnitSchema,
  quantity: z.number().positive(),
  grams: z.number().positive(),
  nutrients: nutrientsSchema,
  // When the entry was first logged, as an ISO 8601 timestamp.
  loggedAt: z.iso.datetime(),
});

export type LogEntry = z.infer<typeof logEntrySchema>;

// A food the user logged lately, with the amount of its last entry, to log again in one tap.
export const recentFoodSchema = z.object({
  food: foodSchema,
  unit: entryUnitSchema,
  quantity: z.number().positive(),
  grams: z.number().positive(),
});

export type RecentFood = z.infer<typeof recentFoodSchema>;

// What `GET /recent-foods` answers: the last 20 different foods logged, newest first.
export const recentFoodsResponseSchema = z.object({
  foods: z.array(recentFoodSchema),
});

export type RecentFoodsResponse = z.infer<typeof recentFoodsResponseSchema>;

// One meal of a day: its entries, oldest first, and their totals.
export const mealLogSchema = z.object({
  meal: mealSchema,
  entries: z.array(logEntrySchema),
  totals: nutrientsSchema,
});

export type MealLog = z.infer<typeof mealLogSchema>;

// What `GET /log?date=` answers: the four meals in order, and the day's totals.
export const dayLogSchema = z.object({
  date: logDateSchema,
  meals: z.array(mealLogSchema),
  totals: nutrientsSchema,
});

export type DayLog = z.infer<typeof dayLogSchema>;

// The grams eaten for an amount entered in `unit`, or null for servings of a food without a serving.
export function calculateEntryGrams(unit: EntryUnit, quantity: number, serving: Serving | null): number | null {
  if (unit === "grams") return quantity;
  return serving === null ? null : serving.grams * quantity;
}

export function sumNutrients(list: Nutrients[]): Nutrients {
  const total = Object.fromEntries(nutrientKeys.map((key) => [key, 0])) as Nutrients;
  for (const nutrients of list) {
    for (const key of nutrientKeys) total[key] += nutrients[key];
  }
  return total;
}

function padTwoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

// The local calendar date of `date`, as YYYY-MM-DD.
export function getLocalDate(date: Date): LogDate {
  return `${date.getFullYear()}-${padTwoDigits(date.getMonth() + 1)}-${padTwoDigits(date.getDate())}`;
}

// The date `days` days after `date` (before it when negative).
export function addDays(date: LogDate, days: number): LogDate {
  const moved = new Date(`${date}T00:00:00Z`);
  moved.setUTCDate(moved.getUTCDate() + days);
  return moved.toISOString().slice(0, 10);
}
