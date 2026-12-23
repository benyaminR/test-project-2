import { describe, expect, it } from "vitest";
import { convertCmToFeetInches, convertFeetInchesToCm, convertGramsToOunces, convertKgToLb, convertLbToKg, convertOuncesToGrams } from "../src";

describe("kilograms and pounds", () => {
  it("turns 60 kg into 132.28 lb", () => {
    expect(convertKgToLb(60)).toBeCloseTo(132.277, 3);
  });

  it("turns 140 lb into 63.50 kg", () => {
    expect(convertLbToKg(140)).toBeCloseTo(63.503, 3);
  });
});

describe("centimetres and feet and inches", () => {
  it("shows 165 cm as 5 ft 5 in", () => {
    expect(convertCmToFeetInches(165)).toEqual({ feet: 5, inches: 5 });
  });

  it("carries 11.6 inches over to the next foot", () => {
    // 182.6 cm = 71.89 in, which rounds to 72 in = 6 ft 0 in.
    expect(convertCmToFeetInches(182.6)).toEqual({ feet: 6, inches: 0 });
  });

  it("turns 5 ft 10 in into 177.8 cm", () => {
    expect(convertFeetInchesToCm(5, 10)).toBeCloseTo(177.8, 5);
  });
});

describe("grams and ounces", () => {
  it("counts 28.3495 g in an ounce", () => {
    expect(convertOuncesToGrams(1)).toBeCloseTo(28.3495, 4);
    expect(convertGramsToOunces(283.495)).toBeCloseTo(10, 5);
  });
});
