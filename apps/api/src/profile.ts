import type { FastifyInstance } from "fastify";
import {
  type GoalOverrides,
  type GoalsResponse,
  type Profile,
  calculateGoals,
  goalOverridesSchema,
  noGoalOverrides,
  profileSchema,
} from "@plate/shared";
import { refuse } from "./auth";
import type { AppDatabase } from "./database";

interface ProfileRow {
  sex: Profile["sex"];
  age: number;
  height_cm: number;
  weight_kg: number;
  activity_level: Profile["activityLevel"];
  weight_goal: Profile["weightGoal"];
  units: Profile["units"];
}

export function registerProfile(app: FastifyInstance, database: AppDatabase): void {
  const findProfile = database.prepare<[number], ProfileRow>(
    "SELECT sex, age, height_cm, weight_kg, activity_level, weight_goal, units FROM profiles WHERE user_id = ?",
  );
  const saveProfile = database.prepare<[number, string, number, number, number, string, string, string], unknown>(
    `INSERT INTO profiles (user_id, sex, age, height_cm, weight_kg, activity_level, weight_goal, units)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id) DO UPDATE SET
       sex = excluded.sex, age = excluded.age, height_cm = excluded.height_cm, weight_kg = excluded.weight_kg,
       activity_level = excluded.activity_level, weight_goal = excluded.weight_goal, units = excluded.units`,
  );
  const findOverrides = database.prepare<[number], GoalOverrides>(
    "SELECT calories, protein, carbs, fat FROM goal_overrides WHERE user_id = ?",
  );
  const saveOverrides = database.prepare<[number, number | null, number | null, number | null, number | null], unknown>(
    `INSERT INTO goal_overrides (user_id, calories, protein, carbs, fat) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (user_id) DO UPDATE SET
       calories = excluded.calories, protein = excluded.protein, carbs = excluded.carbs, fat = excluded.fat`,
  );

  function readProfile(userId: number): Profile | undefined {
    const row = findProfile.get(userId);
    if (row === undefined) return undefined;
    return {
      sex: row.sex,
      age: row.age,
      heightCm: row.height_cm,
      weightKg: row.weight_kg,
      activityLevel: row.activity_level,
      weightGoal: row.weight_goal,
      units: row.units,
    };
  }

  // The goals are worked out on every read, so a profile change reaches every target not overridden.
  function calculateUserGoals(profile: Profile, userId: number): GoalsResponse {
    return calculateGoals(profile, findOverrides.get(userId) ?? noGoalOverrides);
  }

  app.get("/profile", async (request, reply) => {
    const profile = readProfile(request.userId);
    if (profile === undefined) return refuse(reply, 404, "no_profile");
    return profile;
  });

  app.put("/profile", async (request, reply) => {
    const parsed = profileSchema.safeParse(request.body);
    if (!parsed.success) return refuse(reply, 400, "invalid_profile");
    const { sex, age, heightCm, weightKg, activityLevel, weightGoal, units } = parsed.data;
    saveProfile.run(request.userId, sex, age, heightCm, weightKg, activityLevel, weightGoal, units);
    return parsed.data;
  });

  app.get("/goals", async (request, reply) => {
    const profile = readProfile(request.userId);
    if (profile === undefined) return refuse(reply, 404, "no_profile");
    return calculateUserGoals(profile, request.userId);
  });

  app.put("/goals", async (request, reply) => {
    const parsed = goalOverridesSchema.safeParse(request.body);
    if (!parsed.success) return refuse(reply, 400, "invalid_goal_overrides");
    const profile = readProfile(request.userId);
    if (profile === undefined) return refuse(reply, 404, "no_profile");
    const { calories, protein, carbs, fat } = parsed.data;
    saveOverrides.run(request.userId, calories, protein, carbs, fat);
    return calculateUserGoals(profile, request.userId);
  });
}
