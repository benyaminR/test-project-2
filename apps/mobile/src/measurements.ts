import { type Units, convertCmToFeetInches, convertFeetInchesToCm, convertKgToLb, convertLbToKg, profileSchema } from "@plate/shared";

// What the height and weight fields hold, as typed, in the user's units:
// `height` in cm (metric), `feet` and `inches` (imperial), `weight` in kg or lb.
export interface MeasurementTexts {
  height: string;
  feet: string;
  inches: string;
  weight: string;
}

export const emptyMeasurementTexts: MeasurementTexts = { height: "", feet: "", inches: "", weight: "" };

// Shows a number with at most one decimal: 132.3, 60.
export function formatDecimal(value: number): string {
  return String(Math.round(value * 10) / 10);
}

// Shows a whole number with thousands separators: 2,046.
export function formatWholeNumber(value: number): string {
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function formatBodyWeightUnit(units: Units): string {
  return units === "metric" ? "kg" : "lb";
}

// "60 kg" or "132.3 lb".
export function formatBodyWeight(weightKg: number, units: Units): string {
  return `${formatDecimal(units === "metric" ? weightKg : convertKgToLb(weightKg))} ${formatBodyWeightUnit(units)}`;
}

export function formatMeasurements(heightCm: number, weightKg: number, units: Units): MeasurementTexts {
  const { feet, inches } = convertCmToFeetInches(heightCm);
  return {
    height: units === "metric" ? formatDecimal(heightCm) : "",
    feet: units === "imperial" ? String(feet) : "",
    inches: units === "imperial" ? String(inches) : "",
    weight: formatDecimal(units === "metric" ? weightKg : convertKgToLb(weightKg)),
  };
}

function readNumber(text: string): number | null {
  if (text.trim() === "") return null;
  const value = Number(text.trim().replace(",", "."));
  return Number.isFinite(value) ? value : null;
}

// Metric is stored to a tenth of a cm or kg.
function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

// The height in cm the fields hold, or null when it is not a height the profile takes.
export function readHeightCm(texts: MeasurementTexts, units: Units): number | null {
  let heightCm: number | null;
  if (units === "metric") {
    heightCm = readNumber(texts.height);
  } else {
    const feet = readNumber(texts.feet);
    const inches = texts.inches.trim() === "" ? 0 : readNumber(texts.inches);
    heightCm = feet === null || inches === null ? null : roundToTenth(convertFeetInchesToCm(feet, inches));
  }
  return heightCm !== null && profileSchema.shape.heightCm.safeParse(heightCm).success ? heightCm : null;
}

// The weight in kg the field holds, or null when it is not a weight the profile takes.
export function readWeightKg(texts: MeasurementTexts, units: Units): number | null {
  const typed = readNumber(texts.weight);
  if (typed === null) return null;
  const weightKg = units === "metric" ? typed : roundToTenth(convertLbToKg(typed));
  return profileSchema.shape.weightKg.safeParse(weightKg).success ? weightKg : null;
}
