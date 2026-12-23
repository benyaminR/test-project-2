import { z } from "zod";

// The meals a day is split into, in the order they are shown.
export const mealSchema = z.enum(["breakfast", "lunch", "dinner", "snacks"]);

export type Meal = z.infer<typeof mealSchema>;
