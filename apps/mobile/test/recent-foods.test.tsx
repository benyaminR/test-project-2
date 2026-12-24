import { userEvent } from "@testing-library/react-native";
import { router } from "expo-router";
import { act, renderRouter, screen, within } from "expo-router/testing-library";
import type { Food, Profile } from "@plate/shared";
import { type StartEntry, fakeLogBackend, noNutrients } from "./support/fake-log-backend";
import { secureStoreItems } from "./support/fake-secure-store";

jest.mock("expo-secure-store", () => jest.requireActual("./support/fake-secure-store").fakeSecureStore);

const testerProfile: Profile = {
  sex: "female",
  age: 30,
  heightCm: 165,
  weightKg: 60,
  activityLevel: "moderate",
  weightGoal: "keep",
  units: "metric",
};

// 160 kcal per 100 g; no serving.
const chickenBreast: Food = {
  fdcId: 171477,
  name: "Chicken breast",
  brand: null,
  nutrientsPerGram: { ...noNutrients, calories: 1.6, protein: 0.31, fat: 0.036 },
  serving: null,
};

// 380 kcal per 100 g; a serving of ½ cup, 40 g (152 kcal).
const oats: Food = {
  fdcId: 173904,
  name: "Oats",
  brand: "Quaker",
  nutrientsPerGram: { ...noNutrients, calories: 3.8, protein: 0.13, carbs: 0.68, fat: 0.065 },
  serving: { label: "½ cup", grams: 40 },
};

// Wednesday 23 December 2026, 9:30 in the morning, local time.
const now = new Date(2026, 11, 23, 9, 30);
const today = "2026-12-23";
const yesterday = "2026-12-22";

function createEntry(food: Food, grams: number, date = yesterday): StartEntry {
  return { date, meal: "breakfast", food, unit: "grams", quantity: grams, grams };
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

async function openAddFood(meal: string) {
  const user = userEvent.setup();
  await renderRouter("./app", { initialUrl: "/" });
  await user.press(await screen.findByRole("button", { name: `Add food to ${meal}` }));
  expect(await screen.findByRole("header", { name: `Add to ${meal}` })).toBeVisible();
  return user;
}

function queryRecentFoodButtons() {
  return screen.queryAllByRole("button", { name: /^Add .* again$/ });
}

describe("Recent foods in Add food", () => {
  it("shows a food logged earlier under Recent, once, with its last amount and kcal", async () => {
    fakeLogBackend({
      profile: testerProfile,
      entries: [createEntry(oats, 40, "2026-12-20"), createEntry(chickenBreast, 150), createEntry(oats, 80)],
    });
    await openAddFood("Lunch");

    expect(await screen.findByText("Recent")).toBeVisible();
    const oatsCard = await screen.findByRole("button", { name: "Add Oats, 80 g, 304 kcal again" });
    expect(within(oatsCard).getByText("Oats")).toBeVisible();
    expect(within(oatsCard).getByText("80 g")).toBeVisible();
    expect(within(oatsCard).getByText("304")).toBeVisible();
    expect(queryRecentFoodButtons().map((button) => button.props.accessibilityLabel)).toEqual([
      "Add Oats, 80 g, 304 kcal again",
      "Add Chicken breast, 150 g, 240 kcal again",
    ]);
  });

  it("shows every recent food the backend gives, up to its 20", async () => {
    const foods = Array.from({ length: 22 }, (_, index): Food => ({
      fdcId: index + 1,
      name: `Food ${index + 1}`,
      brand: null,
      nutrientsPerGram: { ...noNutrients, calories: 1 },
      serving: null,
    }));
    fakeLogBackend({ profile: testerProfile, entries: foods.map((food) => createEntry(food, 100)) });
    await openAddFood("Lunch");

    await screen.findByRole("button", { name: "Add Food 22, 100 g, 100 kcal again" });
    expect(queryRecentFoodButtons()).toHaveLength(20);
    expect(screen.queryByRole("button", { name: /^Add Food 2, / })).toBeNull();
  });

  it("hides Recent while the search field has text", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createEntry(oats, 80)], foods: [chickenBreast] });
    const user = await openAddFood("Lunch");
    await screen.findByRole("button", { name: /^Add Oats/ });

    await user.type(screen.getByLabelText("Search foods"), "chicken");

    await screen.findByRole("button", { name: /^Chicken breast/ });
    expect(screen.queryByText("Recent")).toBeNull();
    expect(queryRecentFoodButtons()).toHaveLength(0);
  });

  it("keeps Recent under the message when food search is down, and still adds a recent food in one tap", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, entries: [createEntry(chickenBreast, 150)], isSearchDown: true });
    const user = await openAddFood("Lunch");
    await screen.findByRole("button", { name: /^Add Chicken breast/ });

    await user.type(screen.getByLabelText("Search foods"), "oats");

    expect(await screen.findByText("Food search isn't available right now. Try again.")).toBeVisible();
    expect(screen.getByText("Recent")).toBeVisible();
    await user.press(screen.getByRole("button", { name: "Add Chicken breast, 150 g, 240 kcal again" }));

    expect(await within(await screen.findByLabelText("Lunch meal")).findByText("240 kcal")).toBeVisible();
    expect(backend.requests.filter(({ method }) => method === "POST")).toMatchObject([
      { path: "/log/entries", body: { date: today, meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 } },
    ]);
  });

  it("adds a recent food in one tap with its last amount to the meal Add food was opened for, and goes back to Today", async () => {
    const backend = fakeLogBackend({
      profile: testerProfile,
      entries: [{ date: yesterday, meal: "breakfast", food: oats, unit: "servings", quantity: 2, grams: 80 }],
    });
    const user = await openAddFood("Snacks");

    await user.press(await screen.findByRole("button", { name: "Add Oats, 2 × ½ cup (80 g), 304 kcal again" }));

    const snacks = await screen.findByLabelText("Snacks meal");
    expect(await within(snacks).findByRole("button", { name: /^Oats/ })).toBeVisible();
    expect(within(snacks).getByText("304 kcal")).toBeVisible();
    expect(backend.requests.filter(({ method }) => method === "POST")).toMatchObject([
      { path: "/log/entries", body: { date: today, meal: "snacks", food: oats, unit: "servings", quantity: 2 } },
    ]);
    expect(backend.requests.some(({ path }) => path.startsWith("/foods/"))).toBe(false);
  });

  it("adds it to the day Add food was opened for, and goes back to Today", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, entries: [createEntry(chickenBreast, 150)] });
    const user = userEvent.setup();
    await renderRouter("./app", { initialUrl: "/" });
    await screen.findByRole("button", { name: "Add food to Dinner" });
    // Today can't open a past day yet, so Add food is opened over it for one.
    await act(async () => router.push({ pathname: "/add-food", params: { meal: "dinner", date: "2026-12-20" } }));

    await user.press(await screen.findByRole("button", { name: "Add Chicken breast, 150 g, 240 kcal again" }));

    expect(await screen.findByRole("button", { name: "Add food to Dinner" })).toBeVisible();
    expect(screen.queryByRole("header", { name: "Add to Dinner" })).toBeNull();
    expect(backend.requests.filter(({ method }) => method === "POST")).toMatchObject([
      { path: "/log/entries", body: { date: "2026-12-20", meal: "dinner", food: chickenBreast, unit: "grams", quantity: 150 } },
    ]);
  });
});
