import { describe, expect, it } from "vitest";
import { type GoalOverrides, type Profile, calculateGoals, noGoalOverrides } from "../src";

const tester: Profile = {
  sex: "female",
  age: 30,
  heightCm: 165,
  weightKg: 60,
  activityLevel: "moderate",
  weightGoal: "keep",
  units: "metric",
};

function calculateTargetValues(profile: Profile, overrides: GoalOverrides = noGoalOverrides) {
  const goals = calculateGoals(profile, overrides);
  return { calories: goals.calories.value, protein: goals.protein.value, carbs: goals.carbs.value, fat: goals.fat.value };
}

describe("calculateGoals", () => {
  it("gives a woman of 30, 165 cm, 60 kg, moderate, keep 2046 kcal, 108 g protein, 57 g fat, 276 g carbs", () => {
    expect(calculateTargetValues(tester)).toEqual({ calories: 2046, protein: 108, carbs: 276, fat: 57 });
  });

  it("marks every target as calculated when nothing is overridden", () => {
    expect(calculateGoals(tester, noGoalOverrides).calories).toEqual({ value: 2046, calculated: 2046, isOverridden: false });
  });

  it("works out a man's target with +5 and the activity factor", () => {
    // BMR 10 × 80 + 6.25 × 180 − 5 × 40 + 5 = 1730; × 1.2 = 2076.
    expect(calculateTargetValues({ ...tester, sex: "male", age: 40, heightCm: 180, weightKg: 80, activityLevel: "sedentary" }).calories).toBe(2076);
  });

  it.each([
    ["light", 1815],
    ["active", 2277],
    ["veryActive", 2508],
  ] as const)("uses the %s activity factor", (activityLevel, calories) => {
    // BMR 1320.25 × 1.375 = 1815.3, × 1.725 = 2277.4, × 1.9 = 2508.48.
    expect(calculateTargetValues({ ...tester, activityLevel }).calories).toBe(calories);
  });

  it("takes 500 kcal off to lose and adds 300 kcal to gain", () => {
    expect(calculateTargetValues({ ...tester, weightGoal: "lose" }).calories).toBe(1546);
    expect(calculateTargetValues({ ...tester, weightGoal: "gain" }).calories).toBe(2346);
  });

  it("never goes below 1200 kcal for a woman", () => {
    // BMR 10 × 45 + 6.25 × 150 − 5 × 80 − 161 = 826.5; × 1.2 − 500 = 491.8.
    const small: Profile = { ...tester, age: 80, heightCm: 150, weightKg: 45, activityLevel: "sedentary", weightGoal: "lose" };
    expect(calculateTargetValues(small).calories).toBe(1200);
  });

  it("never goes below 1500 kcal for a man", () => {
    // BMR 10 × 50 + 6.25 × 155 − 5 × 80 + 5 = 1073.75; × 1.2 − 500 = 788.5.
    const small: Profile = { ...tester, sex: "male", age: 80, heightCm: 155, weightKg: 50, activityLevel: "sedentary", weightGoal: "lose" };
    expect(calculateTargetValues(small).calories).toBe(1500);
  });

  it("follows the weight: 70 kg gives 2201 kcal, 126 g protein, 61 g fat, 287 g carbs", () => {
    // BMR 1420.25 × 1.55 = 2201.4; fat 2201 × 0.25 ÷ 9 = 61.1; carbs (2201 − 504 − 550.25) ÷ 4 = 286.7.
    expect(calculateTargetValues({ ...tester, weightKg: 70 })).toEqual({ calories: 2201, protein: 126, carbs: 287, fat: 61 });
  });

  it("works fat and carbs out from an overridden calorie target", () => {
    // fat 2500 × 0.25 ÷ 9 = 69.4; carbs (2500 − 432 − 625) ÷ 4 = 360.75.
    const goals = calculateGoals(tester, { ...noGoalOverrides, calories: 2500 });
    expect(goals.calories).toEqual({ value: 2500, calculated: 2046, isOverridden: true });
    expect(goals.fat).toEqual({ value: 69, calculated: 69, isOverridden: false });
    expect(goals.carbs).toEqual({ value: 361, calculated: 361, isOverridden: false });
  });

  it("keeps an overridden macro as set, and shows its calculated value beside it", () => {
    const goals = calculateGoals(tester, { ...noGoalOverrides, protein: 120 });
    expect(goals.protein).toEqual({ value: 120, calculated: 108, isOverridden: true });
  });

  it("never gives carbs below 0", () => {
    expect(calculateTargetValues(tester, { ...noGoalOverrides, calories: 1000, protein: 300 }).carbs).toBe(0);
  });
});
