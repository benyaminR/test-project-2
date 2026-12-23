// Everything is stored in metric; these turn it into imperial units for display and back.
const kgPerLb = 0.45359237;
const cmPerInch = 2.54;
const inchesPerFoot = 12;
export const gramsPerOunce = 28.3495;

export function convertKgToLb(kg: number): number {
  return kg / kgPerLb;
}

export function convertLbToKg(lb: number): number {
  return lb * kgPerLb;
}

// A height in whole feet and whole inches (0–11).
export function convertCmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / cmPerInch);
  return { feet: Math.floor(totalInches / inchesPerFoot), inches: totalInches % inchesPerFoot };
}

export function convertFeetInchesToCm(feet: number, inches: number): number {
  return (feet * inchesPerFoot + inches) * cmPerInch;
}

export function convertGramsToOunces(grams: number): number {
  return grams / gramsPerOunce;
}

export function convertOuncesToGrams(ounces: number): number {
  return ounces * gramsPerOunce;
}
