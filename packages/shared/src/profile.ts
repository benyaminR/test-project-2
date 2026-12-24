import { z } from "zod";

export const minimumAge = 18;
export const maximumAge = 99;

export const sexSchema = z.enum(["female", "male"]);
export type Sex = z.infer<typeof sexSchema>;

export const activityLevelSchema = z.enum(["sedentary", "light", "moderate", "active", "veryActive"]);
export type ActivityLevel = z.infer<typeof activityLevelSchema>;

export const weightGoalSchema = z.enum(["lose", "keep", "gain"]);
export type WeightGoal = z.infer<typeof weightGoalSchema>;

export const unitsSchema = z.enum(["metric", "imperial"]);
export type Units = z.infer<typeof unitsSchema>;

// The body of `PUT /profile` and what `GET /profile` answers. Height and weight are always metric;
// `units` only says how the app shows them.
export const profileSchema = z.object({
  sex: sexSchema,
  age: z.int().min(minimumAge).max(maximumAge),
  heightCm: z.number().min(50).max(275),
  weightKg: z.number().min(20).max(400),
  activityLevel: activityLevelSchema,
  weightGoal: weightGoalSchema,
  units: unitsSchema,
});

export type Profile = z.infer<typeof profileSchema>;
