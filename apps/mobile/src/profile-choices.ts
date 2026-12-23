import type { ActivityLevel, Sex, Units, WeightGoal } from "@plate/shared";

export const sexChoices: readonly { value: Sex; label: string }[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
];

export const activityChoices: readonly { value: ActivityLevel; label: string; hint: string }[] = [
  { value: "sedentary", label: "Sedentary", hint: "Desk job, little walking" },
  { value: "light", label: "Light", hint: "Walks, exercise 1–3 days a week" },
  { value: "moderate", label: "Moderate", hint: "Exercise 3–5 days a week" },
  { value: "active", label: "Active", hint: "Hard exercise 6–7 days a week" },
  { value: "veryActive", label: "Very active", hint: "Physical job or training twice a day" },
];

export const weightGoalChoices: readonly { value: WeightGoal; label: string; shortLabel: string }[] = [
  { value: "lose", label: "Lose weight", shortLabel: "Lose" },
  { value: "keep", label: "Keep weight", shortLabel: "Keep" },
  { value: "gain", label: "Gain weight", shortLabel: "Gain" },
];

export function describeWeightGoal(weightGoal: WeightGoal, units: Units): string {
  switch (weightGoal) {
    case "lose":
      return units === "metric" ? "About 0.5 kg a week" : "About 1 lb a week";
    case "keep":
      return "Eat what you burn";
    case "gain":
      return units === "metric" ? "About 0.25 kg a week" : "About 0.5 lb a week";
  }
}

export const unitsChoices: readonly { value: Units; label: string }[] = [
  { value: "metric", label: "Metric" },
  { value: "imperial", label: "Imperial" },
];
