import { describe, expect, it } from "vitest";
import { addDays, calculateEntryGrams, getLocalDate, logDateSchema } from "../src";

describe("calculateEntryGrams", () => {
  it("takes grams as they are", () => {
    expect(calculateEntryGrams("grams", 150, null)).toBe(150);
  });

  it("gives the grams of the serving × the quantity", () => {
    expect(calculateEntryGrams("servings", 1.5, { label: "1 cup", grams: 240 })).toBe(360);
  });

  it("gives null for servings of a food that has no serving", () => {
    expect(calculateEntryGrams("servings", 1, null)).toBeNull();
  });
});

describe("getLocalDate", () => {
  it("gives the local calendar date as YYYY-MM-DD", () => {
    expect(getLocalDate(new Date(2026, 11, 23, 23, 59))).toBe("2026-12-23");
    expect(getLocalDate(new Date(2026, 0, 5, 0, 1))).toBe("2026-01-05");
  });
});

describe("addDays", () => {
  it("moves a date across a month and a year", () => {
    expect(addDays("2026-12-23", -6)).toBe("2026-12-17");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("logDateSchema", () => {
  it("takes a real date", () => {
    expect(logDateSchema.safeParse("2024-02-29").success).toBe(true);
  });

  it.each(["2026-02-30", "2026-13-01", "2026-1-05", "yesterday", ""])("refuses %j", (date) => {
    expect(logDateSchema.safeParse(date).success).toBe(false);
  });
});
