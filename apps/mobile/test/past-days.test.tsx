import { userEvent } from "@testing-library/react-native";
import { act, renderRouter, screen, within } from "expo-router/testing-library";
import { AppState, type AppStateStatus } from "react-native";
import { type Food, type Profile } from "@plate/shared";
import { type StartEntry, fakeLogBackend, noNutrients } from "./support/fake-log-backend";
import { secureStoreItems } from "./support/fake-secure-store";

jest.mock("expo-secure-store", () => jest.requireActual("./support/fake-secure-store").fakeSecureStore);

// Calculated calorie target: 2,046 kcal.
const testerProfile: Profile = {
  sex: "female",
  age: 30,
  heightCm: 165,
  weightKg: 60,
  activityLevel: "moderate",
  weightGoal: "keep",
  units: "metric",
};

// 160 kcal, 31 g protein, 3.6 g fat per 100 g; no serving.
const chickenBreast: Food = {
  fdcId: 171477,
  name: "Chicken breast",
  brand: null,
  nutrientsPerGram: { ...noNutrients, calories: 1.6, protein: 0.31, fat: 0.036 },
  serving: null,
};

// 380 kcal, 13 g protein, 68 g carbs, 6.5 g fat per 100 g; a serving of ½ cup, 40 g.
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



function createOatsEntry(date: string, grams = 80): StartEntry {
  return { date, meal: "breakfast", food: oats, unit: "grams", quantity: grams, grams };
}

function createChickenEntry(date: string, grams = 150): StartEntry {
  return { date, meal: "lunch", food: chickenBreast, unit: "grams", quantity: grams, grams };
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
  jest.restoreAllMocks();
});

async function openToday() {
  const user = userEvent.setup();
  await renderRouter("./app", { initialUrl: "/" });
  await screen.findByRole("button", { name: "Add food to Breakfast" });
  return user;
}

function getMealCard(meal: string) {
  return screen.getByLabelText(`${meal} meal`);
}

async function goToYesterday(user: ReturnType<typeof userEvent.setup>) {
  await user.press(await screen.findByRole("button", { name: "Previous day" }));
  expect(await screen.findByText("Tue 22 Dec")).toBeVisible();
  await within(await screen.findByLabelText("Breakfast meal")).findByText(/kcal|Nothing logged yet/);
}

describe("the date header", () => {
  it("shows yesterday's log with the previous arrow, and can't go past today with the next one", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createOatsEntry(today), createChickenEntry(yesterday)] });
    const user = await openToday();
    expect(await screen.findByText("Wed 23 Dec")).toBeVisible();
    expect(screen.getByRole("button", { name: "Next day" })).toBeDisabled();

    await goToYesterday(user);

    expect(screen.getByRole("header", { name: "Yesterday" })).toBeVisible();
    expect(await within(getMealCard("Lunch")).findByText("240 kcal")).toBeVisible();
    expect(within(getMealCard("Breakfast")).getByText("Nothing logged yet")).toBeVisible();
    expect(screen.getByRole("button", { name: "Next day" })).toBeEnabled();

    await user.press(screen.getByRole("button", { name: "Next day" }));

    expect(await screen.findByText("Wed 23 Dec")).toBeVisible();
    expect(screen.getByRole("header", { name: "Today" })).toBeVisible();
    expect(await within(getMealCard("Breakfast")).findByText("304 kcal")).toBeVisible();
    expect(screen.getByRole("button", { name: "Next day" })).toBeDisabled();
  });
});

describe("a past day", () => {
  it("adds food to that day only, and stays on it after adding", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, foods: [chickenBreast], entries: [createOatsEntry(today)] });
    const user = await openToday();
    await goToYesterday(user);

    await user.press(screen.getByRole("button", { name: "Add food to Lunch" }));
    await user.type(await screen.findByLabelText("Search foods"), "Chicken");
    await user.press(await screen.findByRole("button", { name: /^Chicken breast/ }));
    await screen.findByRole("header", { name: "Chicken breast" });
    await user.clear(screen.getByLabelText("Amount"));
    await user.type(screen.getByLabelText("Amount"), "150");
    await user.press(screen.getByRole("button", { name: /^Add to Lunch/ }));

    expect(await within(await screen.findByLabelText("Lunch meal")).findByText("240 kcal")).toBeVisible();
    expect(screen.getByText("Tue 22 Dec")).toBeVisible();
    expect(backend.requests.find(({ method }) => method === "POST")?.body).toMatchObject({ date: yesterday, meal: "lunch" });
    expect(backend.entries.map(({ date, food }) => [date, food.name])).toEqual([
      [today, "Oats"],
      [yesterday, "Chicken breast"],
    ]);
  });

  it("edits an entry of that day, and today's stays as it was", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, entries: [createChickenEntry(today), createChickenEntry(yesterday)] });
    const user = await openToday();
    await goToYesterday(user);

    await user.press(await within(getMealCard("Lunch")).findByRole("button", { name: /^Chicken breast/ }));
    await screen.findByRole("header", { name: "Edit entry" });
    await user.clear(screen.getByLabelText("Amount"));
    await user.type(screen.getByLabelText("Amount"), "200");
    await user.press(screen.getByRole("button", { name: "Save" }));

    expect(await within(await screen.findByLabelText("Lunch meal")).findByText("320 kcal")).toBeVisible();
    expect(screen.getByText("Tue 22 Dec")).toBeVisible();
    expect(backend.entries.map(({ date, grams }) => [date, grams])).toEqual([
      [today, 150],
      [yesterday, 200],
    ]);
  });

  it("deletes an entry of that day, and today's stays", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, entries: [createChickenEntry(today), createChickenEntry(yesterday)] });
    const user = await openToday();
    await goToYesterday(user);

    await user.press(await within(getMealCard("Lunch")).findByRole("button", { name: /^Chicken breast/ }));
    await screen.findByRole("header", { name: "Edit entry" });
    await user.press(screen.getByRole("button", { name: "Delete entry" }));
    await user.press(within(screen.getByLabelText("Delete entry?")).getByRole("button", { name: "Delete" }));

    expect(await within(await screen.findByLabelText("Lunch meal")).findByText("Nothing logged yet")).toBeVisible();
    expect(screen.getByText("Tue 22 Dec")).toBeVisible();
    expect(backend.entries.map(({ date }) => date)).toEqual([today]);
  });

  it("goes back to today with the Today link", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createOatsEntry(today)] });
    const user = await openToday();
    expect(screen.queryByRole("link", { name: "Today" })).toBeNull();
    await goToYesterday(user);
    await user.press(screen.getByRole("button", { name: "Previous day" }));
    expect(await screen.findByText("Mon 21 Dec")).toBeVisible();

    await user.press(screen.getByRole("link", { name: "Today" }));

    expect(await screen.findByText("Wed 23 Dec")).toBeVisible();
    expect(await within(getMealCard("Breakfast")).findByText("304 kcal")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Today" })).toBeNull();
  });
});

describe("going back to today", () => {
  it("shows today again when the Today tab is tapped on a past day", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createOatsEntry(today)] });
    const user = await openToday();
    await goToYesterday(user);

    await user.press(screen.getByRole("button", { name: /^Today/ }));

    expect(await screen.findByText("Wed 23 Dec")).toBeVisible();
    expect(await within(getMealCard("Breakfast")).findByText("304 kcal")).toBeVisible();
  });

  it("shows today again when the app comes back to the front on a past day", async () => {
    const appStateListeners: ((state: AppStateStatus) => void)[] = [];
    jest.spyOn(AppState, "addEventListener").mockImplementation((type, listener) => {
      if (type === "change") appStateListeners.push(listener);
      return { remove: () => {} };
    });
    fakeLogBackend({ profile: testerProfile, entries: [createOatsEntry(today)] });
    const user = await openToday();
    await goToYesterday(user);

    await act(async () => {
      for (const listener of appStateListeners) listener("active");
    });

    expect(await screen.findByText("Wed 23 Dec")).toBeVisible();
    expect(await within(getMealCard("Breakfast")).findByText("304 kcal")).toBeVisible();
  });

  it("keeps a day opened from History", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createChickenEntry("2026-12-20")] });
    const user = userEvent.setup();
    await renderRouter("./app", { initialUrl: "/history" });

    await user.press(await screen.findByRole("button", { name: "Open Sun 20, 240 kcal eaten" }));

    expect(await screen.findByText("Sun 20 Dec")).toBeVisible();
    expect(await within(getMealCard("Lunch")).findByText("240 kcal")).toBeVisible();
  });
});

describe("the calendar", () => {
  it("opens any past day, and no future day", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, entries: [createChickenEntry("2026-12-05"), createOatsEntry("2026-11-30")] });
    const user = await openToday();

    await user.press(screen.getByRole("button", { name: "Pick a date" }));
    const calendar = await screen.findByLabelText("Calendar");
    expect(within(calendar).getByText("December 2026")).toBeVisible();
    expect(within(calendar).getByRole("button", { name: "Next month" })).toBeDisabled();
    expect(within(calendar).getByRole("button", { name: "Thu 24 Dec" })).toBeDisabled();
    expect(within(calendar).getByRole("button", { name: "Thu 31 Dec" })).toBeDisabled();
    expect(within(calendar).getByRole("button", { name: "Wed 23 Dec" })).toBeEnabled();
    await user.press(within(calendar).getByRole("button", { name: "Sat 5 Dec" }));

    expect(screen.queryByLabelText("Calendar")).toBeNull();
    expect(await screen.findByText("Sat 5 Dec")).toBeVisible();
    expect(screen.getByRole("header", { name: "Saturday" })).toBeVisible();
    expect(await within(getMealCard("Lunch")).findByText("240 kcal")).toBeVisible();

    await user.press(screen.getByRole("button", { name: "Pick a date" }));
    await user.press(within(await screen.findByLabelText("Calendar")).getByRole("button", { name: "Previous month" }));
    expect(within(screen.getByLabelText("Calendar")).getByText("November 2026")).toBeVisible();
    await user.press(within(screen.getByLabelText("Calendar")).getByRole("button", { name: "Mon 30 Nov" }));

    expect(await screen.findByText("Mon 30 Nov")).toBeVisible();
    expect(await within(getMealCard("Breakfast")).findByText("304 kcal")).toBeVisible();
    expect(backend.requests.some(({ path }) => path === "/log?date=2026-11-30")).toBe(true);
  });

  it("doesn't open a future day given in the link", async () => {
    const backend = fakeLogBackend({ profile: testerProfile });

    await renderRouter("./app", { initialUrl: "/?date=2026-12-30" });

    expect(await screen.findByText("Wed 23 Dec")).toBeVisible();
    expect(backend.requests.some(({ path }) => path === "/log?date=2026-12-30")).toBe(false);
  });
});

describe("History", () => {
  // Sun 20 Dec: 150 g of chicken and 80 g of oats, 544 kcal, 56.9 g protein, 54.4 g carbs, 10.6 g fat.
  // Wed 23 Dec: 200 g of chicken, 320 kcal, 62 g protein, 0 g carbs, 7.2 g fat.
  // Wed 16 Dec is before the 7 days and isn't shown.
  const weekEntries = [createOatsEntry("2026-12-16"), createChickenEntry("2026-12-20"), createOatsEntry("2026-12-20"), createChickenEntry(today, 200)];

  async function openHistory() {
    const user = userEvent.setup();
    await renderRouter("./app", { initialUrl: "/history" });
    await screen.findByRole("header", { name: "History" });
    await screen.findByRole("button", { name: /^Wed 23 Dec/ });
    return user;
  }

  it("charts the calories of the last 7 days ending today, empty days as 0, against the calorie goal", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, entries: weekEntries });

    await openHistory();

    expect(backend.requests.some(({ path }) => path === "/summary?from=2026-12-17&to=2026-12-23")).toBe(true);
    expect(screen.getAllByRole("button", { name: /kcal$/ }).map((bar) => bar.props.accessibilityLabel)).toEqual([
      "Thu 17 Dec, 0 kcal",
      "Fri 18 Dec, 0 kcal",
      "Sat 19 Dec, 0 kcal",
      "Sun 20 Dec, 544 kcal",
      "Mon 21 Dec, 0 kcal",
      "Tue 22 Dec, 0 kcal",
      "Wed 23 Dec, 320 kcal",
    ]);
    expect(screen.getByLabelText("Calorie goal, 2,046 kcal")).toBeVisible();
  });

  it("shows protein, carbs and fat per day with the Macros switch", async () => {
    fakeLogBackend({ profile: testerProfile, entries: weekEntries });
    const user = await openHistory();
    expect(screen.getByRole("radio", { name: "Calories" })).toBeChecked();

    await user.press(screen.getByRole("radio", { name: "Macros" }));

    expect(screen.getByRole("radio", { name: "Macros" })).toBeChecked();
    expect(screen.getByRole("button", { name: "Sun 20 Dec, protein 57 g, carbs 54 g, fat 11 g" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Wed 23 Dec, protein 62 g, carbs 0 g, fat 7 g" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Fri 18 Dec, protein 0 g, carbs 0 g, fat 0 g" })).toBeVisible();
    expect(screen.queryByRole("button", { name: /kcal$/ })).toBeNull();
    const legend = screen.getByLabelText("Macros legend");
    for (const macro of ["Protein", "Carbs", "Fat"]) expect(within(legend).getByText(macro)).toBeVisible();
  });

  it("shows the 7-day average kcal, protein, carbs and fat", async () => {
    fakeLogBackend({ profile: testerProfile, entries: weekEntries });

    await openHistory();

    // 864 kcal, 118.9 g protein, 54.4 g carbs and 17.8 g fat over the 7 days.
    expect(screen.getByText("7-day average")).toBeVisible();
    expect(within(screen.getByLabelText("Average kcal")).getByText("123")).toBeVisible();
    expect(within(screen.getByLabelText("Average protein")).getByText(/^17/)).toBeVisible();
    expect(within(screen.getByLabelText("Average carbs")).getByText(/^8/)).toBeVisible();
    expect(within(screen.getByLabelText("Average fat")).getByText(/^3/)).toBeVisible();
  });

  it("lists the 7 days under Days, newest first, and opens one when it is tapped", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, entries: weekEntries });
    const user = await openHistory();

    expect(screen.getByText("Days")).toBeVisible();
    expect(screen.getAllByRole("button", { name: /^Open / }).map((row) => row.props.accessibilityLabel)).toEqual([
      "Open Today, 320 kcal eaten",
      "Open Tue 22, 0 kcal eaten",
      "Open Mon 21, 0 kcal eaten",
      "Open Sun 20, 544 kcal eaten",
      "Open Sat 19, 0 kcal eaten",
      "Open Fri 18, 0 kcal eaten",
      "Open Thu 17, 0 kcal eaten",
    ]);

    await user.press(screen.getByRole("button", { name: "Open Sun 20, 544 kcal eaten" }));

    expect(await screen.findByText("Sun 20 Dec")).toBeVisible();
    expect(await within(getMealCard("Lunch")).findByText("240 kcal")).toBeVisible();
    expect(backend.requests.some(({ path }) => path === "/log?date=2026-12-20")).toBe(true);
  });

  it("opens a day on Today when it is tapped", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, entries: weekEntries });
    const user = await openHistory();

    await user.press(screen.getByRole("button", { name: /^Sun 20 Dec/ }));

    expect(await screen.findByText("Sun 20 Dec")).toBeVisible();
    expect(screen.getByRole("header", { name: "Sunday" })).toBeVisible();
    expect(await within(getMealCard("Lunch")).findByText("240 kcal")).toBeVisible();
    expect(within(getMealCard("Breakfast")).getByText("304 kcal")).toBeVisible();
    expect(backend.requests.some(({ path }) => path === "/log?date=2026-12-20")).toBe(true);
  });

  it("opens today on Today when today is tapped, after Today showed a past day", async () => {
    fakeLogBackend({ profile: testerProfile, entries: weekEntries });
    const user = await openToday();
    await goToYesterday(user);
    await user.press(screen.getByRole("button", { name: /^History/ }));
    await screen.findByRole("button", { name: /^Wed 23 Dec/ });

    await user.press(screen.getByRole("button", { name: /^Wed 23 Dec/ }));

    expect(await screen.findByRole("header", { name: "Today" })).toBeVisible();
    expect(screen.getByText("Wed 23 Dec")).toBeVisible();
    expect(await within(getMealCard("Lunch")).findByText("320 kcal")).toBeVisible();
  });
});
