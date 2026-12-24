import { userEvent } from "@testing-library/react-native";
import { renderRouter, screen, within } from "expo-router/testing-library";
import { type Food, type Profile } from "@plate/shared";
import { colors } from "../src/theme";
import { type StartEntry, fakeLogBackend, noNutrients } from "./support/fake-log-backend";
import { secureStoreItems } from "./support/fake-secure-store";

jest.mock("expo-secure-store", () => jest.requireActual("./support/fake-secure-store").fakeSecureStore);

// Calculated calorie target 2046 kcal, so a saturated fat limit of 22.7 g.
const testerProfile: Profile = {
  sex: "female",
  age: 30,
  heightCm: 165,
  weightKg: 60,
  activityLevel: "moderate",
  weightGoal: "keep",
  units: "metric",
};

// Per gram; 100 g of it is 2,560 mg sodium, 38 g sugar, 14 g saturated fat, 96 mg vitamin C,
// 9.8 mg iron and 2 µg vitamin B12.
const trailMix: Food = {
  fdcId: 170000,
  name: "Trail mix",
  brand: null,
  nutrientsPerGram: {
    ...noNutrients,
    calories: 4.6,
    sodium: 25.6,
    sugar: 0.38,
    saturatedFat: 0.14,
    vitaminC: 0.96,
    iron: 0.098,
    vitaminB12: 0.02,
  },
  serving: null,
};

// Wednesday 23 December 2026, 9:30 in the morning, local time.
const now = new Date(2026, 11, 23, 9, 30);
const today = "2026-12-23";

function createTrailMixForSnacks(grams: number): StartEntry {
  return { date: today, meal: "snacks", food: trailMix, unit: "grams", quantity: grams, grams };
}

beforeEach(() => {
  // Only the clock is fake: timers run as usual.
  jest.useFakeTimers({
    now,
    doNotFake: [
      "hrtime",
      "nextTick",
      "performance",
      "queueMicrotask",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "requestIdleCallback",
      "cancelIdleCallback",
      "setImmediate",
      "clearImmediate",
      "setInterval",
      "clearInterval",
      "setTimeout",
      "clearTimeout",
    ],
  });
  secureStoreItems.clear();
  secureStoreItems.set("session", JSON.stringify({ token: "tester-token", email: "tester@example.com" }));
  jest.clearAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
});

async function openNutrients() {
  const user = userEvent.setup();
  await renderRouter("./app", { initialUrl: "/" });
  await user.press(await screen.findByRole("button", { name: "Nutrients" }));
  await screen.findByRole("header", { name: "Nutrients" });
  return user;
}

async function findNutrientCard(name: string) {
  return screen.findByLabelText(`${name} daily value`);
}

const allNutrients = [
  "Fiber",
  "Sugar",
  "Saturated fat",
  "Sodium",
  "Potassium",
  "Calcium",
  "Iron",
  "Magnesium",
  "Zinc",
  "Vitamin A",
  "Vitamin C",
  "Vitamin D",
  "Vitamin E",
  "Vitamin K",
  "Vitamin B12",
  "Folate",
];

describe("Nutrients", () => {
  it("opens from Today and asks for the day's log", async () => {
    const backend = fakeLogBackend({ profile: testerProfile });

    await openNutrients();

    expect(backend.requests.filter(({ path }) => path === `/log?date=${today}`).length).toBeGreaterThanOrEqual(2);
  });

  it("shows all 16 nutrients, each with the amount eaten and the daily value of a woman of 30", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createTrailMixForSnacks(100)] });

    await openNutrients();

    for (const name of allNutrients) expect(await findNutrientCard(name)).toBeVisible();
    expect(within(await findNutrientCard("Iron")).getByText("9.8 / 18 mg")).toBeVisible();
    expect(within(await findNutrientCard("Iron")).getByText("54%")).toBeVisible();
    expect(within(await findNutrientCard("Vitamin B12")).getByText("2 / 2.4 µg")).toBeVisible();
    expect(within(await findNutrientCard("Vitamin B12")).getByText("83%")).toBeVisible();
    expect(within(await findNutrientCard("Sugar")).getByText("38 / 50 g")).toBeVisible();
    expect(within(await findNutrientCard("Sugar")).getByText("76%")).toBeVisible();
    expect(within(await findNutrientCard("Calcium")).getByText("0 / 1,000 mg")).toBeVisible();
    expect(within(await findNutrientCard("Calcium")).getByText("0%")).toBeVisible();
    expect(within(await findNutrientCard("Folate")).getByText("0 / 400 µg DFE")).toBeVisible();
  });

  it("measures saturated fat against 10% of the calorie target", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createTrailMixForSnacks(100)] });

    await openNutrients();

    // 10% of 2046 kcal is 22.7 g; 14 g of it is 62%.
    expect(within(await findNutrientCard("Saturated fat")).getByText("14 / 23 g")).toBeVisible();
    expect(within(await findNutrientCard("Saturated fat")).getByText("62%")).toBeVisible();
  });

  it("stops a bar at full width but shows the true percentage", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createTrailMixForSnacks(100)] });

    await openNutrients();

    const vitaminC = await findNutrientCard("Vitamin C");
    expect(within(vitaminC).getByText("96 / 75 mg")).toBeVisible();
    expect(within(vitaminC).getByText("128%")).toBeVisible();
    expect(within(vitaminC).getByRole("progressbar")).toHaveAccessibilityValue({ min: 0, max: 100, now: 100 });
    expect(within(vitaminC).getByTestId("bar-fill")).toHaveStyle({ width: "100%" });
    expect(within(vitaminC).getByTestId("bar-fill")).not.toHaveStyle({ backgroundColor: colors.orange });
  });

  it("turns sodium orange past its limit, and leaves sugar and saturated fat under theirs", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createTrailMixForSnacks(100)] });

    await openNutrients();

    const sodium = await findNutrientCard("Sodium");
    expect(within(sodium).getByText("2,560 / 2,300 mg")).toBeVisible();
    expect(within(sodium).getByText("111%")).toBeVisible();
    expect(within(sodium).getByText("Over")).toBeVisible();
    expect(within(sodium).getByTestId("bar-fill")).toHaveStyle({ width: "100%", backgroundColor: colors.orange });
    expect(within(await findNutrientCard("Sugar")).getByTestId("bar-fill")).not.toHaveStyle({ backgroundColor: colors.orange });
    expect(within(await findNutrientCard("Saturated fat")).getByTestId("bar-fill")).not.toHaveStyle({ backgroundColor: colors.orange });
  });

  it("turns sugar and saturated fat orange past their limits", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createTrailMixForSnacks(200)] });

    await openNutrients();

    // 200 g: 76 g sugar (152%) and 28 g saturated fat (123%).
    for (const name of ["Sugar", "Saturated fat"]) {
      const card = await findNutrientCard(name);
      expect(within(card).getByText("Over")).toBeVisible();
      expect(within(card).getByTestId("bar-fill")).toHaveStyle({ backgroundColor: colors.orange });
    }
    expect(within(await findNutrientCard("Sugar")).getByText("152%")).toBeVisible();
    expect(within(await findNutrientCard("Saturated fat")).getByText("123%")).toBeVisible();
  });

  it("uses the daily values of the user's sex and age", async () => {
    fakeLogBackend({ profile: { ...testerProfile, sex: "male", age: 75 }, entries: [createTrailMixForSnacks(100)] });

    await openNutrients();

    expect(within(await findNutrientCard("Iron")).getByText("9.8 / 8 mg")).toBeVisible();
    expect(within(await findNutrientCard("Vitamin C")).getByText("96 / 90 mg")).toBeVisible();
    expect(within(await findNutrientCard("Vitamin C")).getByText("107%")).toBeVisible();
    expect(within(await findNutrientCard("Calcium")).getByText("0 / 1,200 mg")).toBeVisible();
    expect(within(await findNutrientCard("Vitamin D")).getByText("0 / 20 µg")).toBeVisible();
  });

  it("says when the daily goals can't be loaded, and loads them again on Try again", async () => {
    // Two failures: Today reads the goals for its dashboard first, then Nutrients reads them.
    fakeLogBackend({ profile: testerProfile, entries: [createTrailMixForSnacks(100)], goalsFailures: 2 });
    const user = await openNutrients();

    expect(await screen.findByText("Your daily goals couldn't be loaded.")).toBeVisible();
    await user.press(screen.getByRole("button", { name: "Try again" }));

    expect(within(await findNutrientCard("Saturated fat")).getByText("14 / 23 g")).toBeVisible();
    expect(screen.queryByText("Your daily goals couldn't be loaded.")).toBeNull();
  });

  it("says a nutrient USDA doesn't list for a food counts as 0, in the design's words", async () => {
    fakeLogBackend({ profile: testerProfile });

    await openNutrients();

    expect(await screen.findByText("Nutrients USDA doesn't list for a food count as 0.")).toBeVisible();
  });

  it("keeps the last card of an odd-sized group half width, as in the design", async () => {
    fakeLogBackend({ profile: testerProfile });

    await openNutrients();

    // Limits has 3 cards and Vitamins & minerals 13: Saturated fat and Folate are each alone on their row.
    for (const name of ["Saturated fat", "Folate"]) {
      const row = (await findNutrientCard(name)).parent;
      expect(row?.children).toHaveLength(2);
      expect(row?.children[1]).not.toHaveProp("accessibilityLabel");
    }
  });

  it("goes back to Today", async () => {
    fakeLogBackend({ profile: testerProfile });
    const user = await openNutrients();

    await user.press(screen.getByRole("button", { name: "Today" }));

    expect(await screen.findByRole("button", { name: "Add food to Breakfast" })).toBeVisible();
  });
});
