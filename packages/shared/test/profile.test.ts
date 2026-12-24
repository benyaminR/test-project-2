import { describe, expect, it } from "vitest";
import { profileSchema } from "../src";

const profile = {
  sex: "female",
  age: 30,
  heightCm: 165,
  weightKg: 60,
  activityLevel: "moderate",
  weightGoal: "keep",
  units: "metric",
};

describe("profileSchema", () => {
  it("accepts a whole profile", () => {
    expect(profileSchema.parse(profile)).toEqual(profile);
  });

  it.each([17, 100, 30.5])("refuses an age of %s", (age) => {
    expect(profileSchema.safeParse({ ...profile, age }).success).toBe(false);
  });

  it.each([18, 99])("accepts an age of %s", (age) => {
    expect(profileSchema.safeParse({ ...profile, age }).success).toBe(true);
  });

  it("refuses an activity level it does not know", () => {
    expect(profileSchema.safeParse({ ...profile, activityLevel: "extreme" }).success).toBe(false);
  });
});
