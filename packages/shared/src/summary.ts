import { z } from "zod";
import { logDateSchema } from "./log";

// The calories and macros eaten on one day, 0 for a day with nothing logged.
export const daySummarySchema = z.object({
  date: logDateSchema,
  calories: z.number().nonnegative(),
  protein: z.number().nonnegative(),
  carbs: z.number().nonnegative(),
  fat: z.number().nonnegative(),
});

export type DaySummary = z.infer<typeof daySummarySchema>;

// What `GET /summary?from=&to=` answers: every day from `from` to `to`, oldest first.
export const summaryResponseSchema = z.object({
  days: z.array(daySummarySchema),
});

export type SummaryResponse = z.infer<typeof summaryResponseSchema>;
