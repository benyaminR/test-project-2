import { userEvent } from "@testing-library/react-native";
import { renderRouter, screen, within } from "expo-router/testing-library";
import { type Food, type LogEntry, type Profile } from "@plate/shared";
import { fakeLogBackend, noNutrients } from "./support/fake-log-backend";
import { secureStoreItems } from "./support/fake-secure-store";

jest.mock("expo-secure-store", () => jest.requireActual("./support/fake-secure-store").fakeSecureStore);

const testerProfile: Profile = {
  sex: "female",
  age: 30,
  heightCm: 165,
  weightKg: 60,
  activityLevel: "moderate",
  goal: "keep",
  units: "metric",
};

// 160 kcal, 31 g protein, 3.6 g fat per 100 g; no serving.
const chickenBreast: Food = {
  fdcId: 171477,
  name: "Chicken breast",
  brand: null,
  nutrientsPerGram: { ...noNutrients, kcal: 1.6, protein: 0.31, fat: 0.036 },
  serving: null,
};

// 380 kcal per 100 g; a serving of ½ cup, 40 g (152 kcal).
const oats: Food = {
  fdcId: 173904,
  name: "Oats",
  brand: "Quaker",
  nutrientsPerGram: { ...noNutrients, kcal: 3.8, protein: 0.13, carbs: 0.68, fat: 0.065 },
  serving: { label: "½ cup", grams: 40 },
};

// Wednesday 23 December 2026, 9:30 in the morning, local time.
const now = new Date(2026, 11, 23, 9, 30);
const today = "2026-12-23";

function createOatsForBreakfast(): Omit<LogEntry, "id" | "nutrients"> {
  return { date: today, meal: "breakfast", food: oats, unit: "grams", quantity: 80, grams: 80 };
}

function createChickenForLunch(): Omit<LogEntry, "id" | "nutrients"> {
  return { date: today, meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150, grams: 150 };
}

// 1 kcal per gram, so the grams eaten are the kcal eaten.
function createRiceForDinner(grams: number): Omit<LogEntry, "id" | "nutrients"> {
  const rice: Food = { fdcId: 169704, name: "Rice", brand: null, nutrientsPerGram: { ...noNutrients, kcal: 1 }, serving: null };
  return { date: today, meal: "dinner", food: rice, unit: "grams", quantity: grams, grams };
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

async function openToday() {
  const user = userEvent.setup();
  await renderRouter("./app", { initialUrl: "/" });
  await screen.findByRole("button", { name: "Add food to Breakfast" });
  return user;
}

function getMealCard(meal: string) {
  return screen.getByLabelText(`${meal} meal`);
}

describe("Today", () => {
  it("moves on to the new day when Today comes back into view after midnight", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, foods: [chickenBreast] });
    const user = await openToday();
    expect(await screen.findByText("Wed 23 Dec")).toBeVisible();

    jest.setSystemTime(new Date(2026, 11, 24, 0, 5));
    await user.press(screen.getByRole("button", { name: "Add food to Lunch" }));
    await user.press(await screen.findByRole("button", { name: "Cancel" }));

    expect(await screen.findByText("Thu 24 Dec")).toBeVisible();
    expect(backend.requests.some(({ path }) => path === "/log?date=2026-12-24")).toBe(true);
  });

  it("offers to add food inside a meal with nothing logged", async () => {
    fakeLogBackend({ profile: testerProfile, foods: [chickenBreast], entries: [createOatsForBreakfast()] });
    const user = await openToday();

    const dinner = await screen.findByLabelText("Dinner meal");
    expect(within(getMealCard("Breakfast")).queryByRole("button", { name: "Add your breakfast" })).toBeNull();
    await user.press(await within(dinner).findByRole("button", { name: "Add your dinner" }));

    expect(await screen.findByLabelText("Search foods")).toBeVisible();
  });

  it("shows the device's local date and asks for that day's log", async () => {
    const backend = fakeLogBackend({ profile: testerProfile });

    await openToday();

    expect(await screen.findByText("Wed 23 Dec")).toBeVisible();
    expect(backend.requests.some(({ path }) => path === `/log?date=${today}`)).toBe(true);
  });

  it("shows the four meals, each with its kcal subtotal and its entries' name, amount and kcal", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createOatsForBreakfast(), createChickenForLunch()] });

    await openToday();

    const breakfast = await screen.findByLabelText("Breakfast meal");
    expect(await within(breakfast).findByText("304 kcal")).toBeVisible();
    const oatsEntry = within(breakfast).getByRole("button", { name: /^Oats/ });
    expect(within(oatsEntry).getByText("80 g")).toBeVisible();
    expect(within(oatsEntry).getByText("304")).toBeVisible();
    expect(within(getMealCard("Lunch")).getByText("240 kcal")).toBeVisible();
    expect(within(getMealCard("Lunch")).getByRole("button", { name: /^Chicken breast/ })).toBeVisible();
    expect(within(getMealCard("Dinner")).getByText("Nothing logged yet")).toBeVisible();
    expect(within(getMealCard("Snacks")).getByText("Nothing logged yet")).toBeVisible();
    for (const meal of ["Breakfast", "Lunch", "Dinner", "Snacks"]) {
      expect(within(getMealCard(meal)).getByRole("button", { name: `Add food to ${meal}` })).toBeVisible();
    }
  });
});

describe("the Today dashboard", () => {
  it("shows the calories left in the ring, with eaten and goal under it", async () => {
    // The tester's calorie target is 2046 kcal; oats 304 + chicken 240 = 544 kcal eaten.
    fakeLogBackend({ profile: testerProfile, entries: [createOatsForBreakfast(), createChickenForLunch()] });

    await openToday();

    const ring = await screen.findByLabelText("Calories left");
    expect(await within(ring).findByText("1,502")).toBeVisible();
    expect(within(ring).getByText("kcal left")).toBeVisible();
    const dashboard = screen.getByLabelText("Today's calories and macros");
    expect(within(dashboard).getByText("544")).toBeVisible();
    expect(within(dashboard).getByText("2,046 kcal")).toBeVisible();
  });

  it("shows protein, carbs and fat eaten against their targets in grams", async () => {
    // Targets 108 / 276 / 57 g; oats 80 g + chicken 150 g give 56.9 g protein, 54.4 g carbs, 10.6 g fat.
    fakeLogBackend({ profile: testerProfile, entries: [createOatsForBreakfast(), createChickenForLunch()] });

    await openToday();

    expect(within(await screen.findByLabelText("Protein")).getByText("57 / 108 g")).toBeVisible();
    expect(within(screen.getByLabelText("Carbs")).getByText("54 / 276 g")).toBeVisible();
    expect(within(screen.getByLabelText("Fat")).getByText("11 / 57 g")).toBeVisible();
  });

  it("shows the grams left and the share eaten of each macro", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createOatsForBreakfast(), createChickenForLunch()] });

    await openToday();

    const protein = await screen.findByLabelText("Protein");
    expect(within(protein).getByText(/^51 g/)).toBeVisible();
    expect(within(protein).getByText("left")).toBeVisible();
    expect(within(protein).getByText("53%")).toBeVisible();
    expect(within(screen.getByLabelText("Carbs")).getByText(/^222 g/)).toBeVisible();
    expect(within(screen.getByLabelText("Carbs")).getByText("20%")).toBeVisible();
    expect(within(screen.getByLabelText("Fat")).getByText(/^46 g/)).toBeVisible();
    expect(within(screen.getByLabelText("Fat")).getByText("19%")).toBeVisible();
  });

  it("shows 0 kcal left at the goal", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createRiceForDinner(2046)] });

    await openToday();

    const ring = await screen.findByLabelText("Calories left");
    expect(within(ring).getByText("0")).toBeVisible();
    expect(within(ring).getByText("kcal left")).toBeVisible();
  });

  it("says how many kcal over, in orange, past the goal", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createRiceForDinner(2146)] });

    await openToday();

    const ring = await screen.findByLabelText("Calories over");
    expect(within(ring).getByText("100")).toHaveStyle({ color: "#F2700F" });
    expect(within(ring).getByText("kcal over")).toHaveStyle({ color: "#F2700F" });
    expect(screen.queryByText("kcal left")).toBeNull();
  });

  it("updates the ring and bars right after adding an entry", async () => {
    fakeLogBackend({ profile: testerProfile, foods: [chickenBreast], entries: [createOatsForBreakfast()] });
    const user = await openToday();
    expect(await within(await screen.findByLabelText("Calories left")).findByText("1,742")).toBeVisible();

    await openFood(user, "Lunch", chickenBreast);
    await typeAmount(user, "150");
    await user.press(screen.getByRole("button", { name: /^Add to Lunch/ }));

    expect(await within(await screen.findByLabelText("Calories left")).findByText("1,502")).toBeVisible();
    expect(within(screen.getByLabelText("Protein")).getByText("57 / 108 g")).toBeVisible();
  });

  it("updates the ring and bars right after editing an entry", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createOatsForBreakfast(), createChickenForLunch()] });
    const user = await openToday();
    await openEntry(user, "Lunch", "Chicken breast");

    await typeAmount(user, "200");
    await user.press(screen.getByRole("button", { name: "Save" }));

    // Chicken 200 g is 320 kcal and 62 g protein; with the oats, 624 kcal and 72.4 g protein.
    expect(await within(await screen.findByLabelText("Calories left")).findByText("1,422")).toBeVisible();
    expect(within(screen.getByLabelText("Protein")).getByText("72 / 108 g")).toBeVisible();
  });

  it("updates the ring and bars right after deleting an entry", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createOatsForBreakfast(), createChickenForLunch()] });
    const user = await openToday();
    await openEntry(user, "Lunch", "Chicken breast");

    await user.press(screen.getByRole("button", { name: "Delete entry" }));
    await user.press(within(screen.getByLabelText("Delete entry?")).getByRole("button", { name: "Delete" }));

    expect(await within(await screen.findByLabelText("Calories left")).findByText("1,742")).toBeVisible();
    expect(within(screen.getByLabelText("Fat")).getByText("5 / 57 g")).toBeVisible();
  });
});

async function openFood(user: ReturnType<typeof userEvent.setup>, meal: string, food: Food) {
  await user.press(screen.getByRole("button", { name: `Add food to ${meal}` }));
  await user.type(await screen.findByLabelText("Search foods"), food.name);
  await user.press(await screen.findByRole("button", { name: new RegExp(`^${food.name}`) }));
  await screen.findByRole("header", { name: food.name });
}

async function typeAmount(user: ReturnType<typeof userEvent.setup>, amount: string) {
  await user.clear(screen.getByLabelText("Amount"));
  await user.type(screen.getByLabelText("Amount"), amount);
}

describe("adding a food", () => {
  it("adds 150 g to Lunch: it shows under Lunch with its kcal, in the Lunch subtotal", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, foods: [chickenBreast] });
    const user = await openToday();
    await openFood(user, "Lunch", chickenBreast);

    await typeAmount(user, "150");
    expect(screen.getByLabelText("Calories")).toHaveTextContent("240");
    expect(screen.getByRole("radio", { name: "Lunch" })).toBeChecked();
    await user.press(screen.getByRole("button", { name: /^Add to Lunch/ }));

    const lunch = await screen.findByLabelText("Lunch meal");
    const entry = await within(lunch).findByRole("button", { name: /^Chicken breast/ });
    expect(within(entry).getByText("150 g")).toBeVisible();
    expect(within(entry).getByText("240")).toBeVisible();
    expect(within(lunch).getByText("240 kcal")).toBeVisible();
    expect(backend.requests.find(({ method }) => method === "POST")).toMatchObject({
      path: "/log/entries",
      headers: { Authorization: "Bearer tester-token" },
      body: { date: today, meal: "lunch", food: chickenBreast, unit: "grams", quantity: 150 },
    });
  });

  it("updates the calories and macros for the amount as it is typed", async () => {
    fakeLogBackend({ profile: testerProfile, foods: [chickenBreast] });
    const user = await openToday();
    await openFood(user, "Dinner", chickenBreast);

    expect(screen.getByLabelText("Calories")).toHaveTextContent("160");
    await typeAmount(user, "250");

    expect(screen.getByLabelText("Calories")).toHaveTextContent("400");
    expect(screen.getByLabelText("Protein")).toHaveTextContent("77.5 g");
    expect(screen.getByLabelText("Fat")).toHaveTextContent("9 g");
    expect(screen.getByText("Per 250 g")).toBeVisible();
  });

  it("adds to the meal picked instead of the one it was opened from", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, foods: [chickenBreast] });
    const user = await openToday();
    await openFood(user, "Lunch", chickenBreast);

    await user.press(screen.getByRole("radio", { name: "Snacks" }));
    await user.press(screen.getByRole("button", { name: /^Add to Snacks/ }));

    expect(await within(await screen.findByLabelText("Snacks meal")).findByText("160 kcal")).toBeVisible();
    expect(backend.requests.find(({ method }) => method === "POST")?.body).toMatchObject({ meal: "snacks" });
  });

  it("adds in servings, storing the grams of the serving × the quantity", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, foods: [oats] });
    const user = await openToday();
    await openFood(user, "Breakfast", oats);

    expect(screen.getByRole("radio", { name: "serving" })).toBeChecked();
    await typeAmount(user, "2");
    expect(screen.getByLabelText("Calories")).toHaveTextContent("304");
    await user.press(screen.getByRole("button", { name: /^Add to Breakfast/ }));

    const entry = await within(await screen.findByLabelText("Breakfast meal")).findByRole("button", { name: /^Oats/ });
    expect(within(entry).getByText("2 × ½ cup (80 g)")).toBeVisible();
    expect(within(entry).getByText("304")).toBeVisible();
    expect(backend.requests.find(({ method }) => method === "POST")?.body).toMatchObject({ unit: "servings", quantity: 2 });
    expect(backend.entries[0]).toMatchObject({ grams: 80 });
  });

  it("shows what the amount comes to in the other unit", async () => {
    fakeLogBackend({ profile: testerProfile, foods: [oats] });
    const user = await openToday();
    await openFood(user, "Breakfast", oats);

    await typeAmount(user, "2");
    expect(screen.getByText("= 80 g")).toBeVisible();
    await user.press(screen.getByRole("radio", { name: "g" }));
    await typeAmount(user, "60");
    expect(screen.getByText("= 1.5 servings")).toBeVisible();
  });

  it("switches a food with a serving to grams", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, foods: [oats] });
    const user = await openToday();
    await openFood(user, "Breakfast", oats);

    await user.press(screen.getByRole("radio", { name: "g" }));
    await typeAmount(user, "50");
    expect(screen.getByLabelText("Calories")).toHaveTextContent("190");
    await user.press(screen.getByRole("button", { name: /^Add to Breakfast/ }));

    await within(await screen.findByLabelText("Breakfast meal")).findByText("190 kcal");
    expect(backend.requests.find(({ method }) => method === "POST")?.body).toMatchObject({ unit: "grams", quantity: 50 });
  });

  it("offers no serving for a food without one", async () => {
    fakeLogBackend({ profile: testerProfile, foods: [chickenBreast] });
    const user = await openToday();
    await openFood(user, "Lunch", chickenBreast);

    expect(screen.getByRole("radio", { name: "g" })).toBeChecked();
    expect(screen.queryByRole("radio", { name: "serving" })).toBeNull();
  });

  it("can't add without an amount", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, foods: [chickenBreast] });
    const user = await openToday();
    await openFood(user, "Lunch", chickenBreast);

    await user.clear(screen.getByLabelText("Amount"));
    await user.press(screen.getByRole("button", { name: /^Add to Lunch/ }));

    expect(screen.getByRole("button", { name: /^Add to Lunch/ })).toBeDisabled();
    expect(backend.requests.some(({ method }) => method === "POST")).toBe(false);
  });
});

describe("in imperial units", () => {
  const imperialProfile: Profile = { ...testerProfile, units: "imperial" };

  it("enters the amount in oz and stores grams", async () => {
    const backend = fakeLogBackend({ profile: imperialProfile, foods: [chickenBreast] });
    const user = await openToday();
    await openFood(user, "Lunch", chickenBreast);

    expect(screen.getByRole("radio", { name: "oz" })).toBeChecked();
    await typeAmount(user, "5");
    // 5 oz = 141.7475 g, at 1.6 kcal per gram.
    expect(screen.getByLabelText("Calories")).toHaveTextContent("227");
    await user.press(screen.getByRole("button", { name: /^Add to Lunch/ }));

    const entry = await within(await screen.findByLabelText("Lunch meal")).findByRole("button", { name: /^Chicken breast/ });
    expect(within(entry).getByText("5 oz")).toBeVisible();
    const posted = backend.requests.find(({ method }) => method === "POST")?.body as { unit: string; quantity: number };
    expect(posted.unit).toBe("grams");
    expect(posted.quantity).toBeCloseTo(141.7475);
  });

  it("shows logged amounts in oz", async () => {
    fakeLogBackend({ profile: imperialProfile, entries: [createChickenForLunch()] });

    await openToday();

    const entry = await within(await screen.findByLabelText("Lunch meal")).findByRole("button", { name: /^Chicken breast/ });
    expect(within(entry).getByText("5.3 oz")).toBeVisible();
  });
});

async function openEntry(user: ReturnType<typeof userEvent.setup>, meal: string, name: string) {
  const entry = await within(await screen.findByLabelText(`${meal} meal`)).findByRole("button", { name: new RegExp(`^${name}`) });
  await user.press(entry);
  await screen.findByRole("header", { name: "Edit entry" });
}

describe("Edit entry", () => {
  it("opens from an entry, with its amount, unit and meal", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createChickenForLunch()] });
    const user = await openToday();

    await openEntry(user, "Lunch", "Chicken breast");

    expect(screen.getByRole("header", { name: "Chicken breast" })).toBeVisible();
    expect(screen.getByLabelText("Amount")).toHaveDisplayValue("150");
    expect(screen.getByRole("radio", { name: "g" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Lunch" })).toBeChecked();
    expect(screen.getByLabelText("Calories")).toHaveTextContent("240");
  });

  it("saves a new amount, and the entry and the meal's subtotal follow", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, entries: [createOatsForBreakfast(), createChickenForLunch()] });
    const user = await openToday();
    await openEntry(user, "Lunch", "Chicken breast");

    await typeAmount(user, "200");
    expect(screen.getByLabelText("Calories")).toHaveTextContent("320");
    await user.press(screen.getByRole("button", { name: "Save" }));

    const lunch = await screen.findByLabelText("Lunch meal");
    expect(await within(lunch).findByText("320 kcal")).toBeVisible();
    expect(within(lunch).getByText("200 g")).toBeVisible();
    expect(backend.requests.find(({ method }) => method === "PATCH")).toMatchObject({
      path: "/log/entries/2",
      body: { meal: "lunch", unit: "grams", quantity: 200 },
    });
  });

  it("moves the entry to another meal, out of the first one's subtotal", async () => {
    fakeLogBackend({ profile: testerProfile, entries: [createOatsForBreakfast(), createChickenForLunch()] });
    const user = await openToday();
    await openEntry(user, "Lunch", "Chicken breast");

    await user.press(screen.getByRole("radio", { name: "Dinner" }));
    await user.press(screen.getByRole("button", { name: /^Save changes/ }));

    const dinner = await screen.findByLabelText("Dinner meal");
    expect(await within(dinner).findByText("240 kcal")).toBeVisible();
    expect(within(dinner).getByRole("button", { name: /^Chicken breast/ })).toBeVisible();
    expect(within(getMealCard("Lunch")).getByText("Nothing logged yet")).toBeVisible();
    expect(within(getMealCard("Breakfast")).getByText("304 kcal")).toBeVisible();
  });

  it("switches an entry to servings", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, entries: [createOatsForBreakfast()] });
    const user = await openToday();
    await openEntry(user, "Breakfast", "Oats");

    await user.press(screen.getByRole("radio", { name: "serving" }));
    expect(screen.getByLabelText("Amount")).toHaveDisplayValue("2");
    await typeAmount(user, "3");
    await user.press(screen.getByRole("button", { name: "Save" }));

    const entry = await within(await screen.findByLabelText("Breakfast meal")).findByRole("button", { name: /^Oats/ });
    expect(await within(entry).findByText("3 × ½ cup (120 g)")).toBeVisible();
    expect(within(entry).getByText("456")).toBeVisible();
    expect(backend.requests.find(({ method }) => method === "PATCH")?.body).toMatchObject({ unit: "servings", quantity: 3 });
  });

  it("can't save without an amount", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, entries: [createChickenForLunch()] });
    const user = await openToday();
    await openEntry(user, "Lunch", "Chicken breast");

    await user.clear(screen.getByLabelText("Amount"));

    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^Save changes/ })).toBeDisabled();
    expect(backend.requests.some(({ method }) => method === "PATCH")).toBe(false);
  });

  it("keeps the entry's nutrition from its own copy when USDA has changed the food", async () => {
    // USDA now gives the chicken 200 kcal per 100 g; the entry was logged at 160.
    const changedChicken: Food = { ...chickenBreast, nutrientsPerGram: { ...chickenBreast.nutrientsPerGram, kcal: 2 } };
    const backend = fakeLogBackend({ profile: testerProfile, entries: [createChickenForLunch()], foods: [changedChicken] });
    const user = await openToday();

    const lunch = await screen.findByLabelText("Lunch meal");
    expect(await within(lunch).findByText("240 kcal")).toBeVisible();
    await openEntry(user, "Lunch", "Chicken breast");

    expect(screen.getByLabelText("Calories")).toHaveTextContent("240");
    expect(backend.requests.some(({ path }) => path.startsWith("/foods/"))).toBe(false);
  });

  it("says so when the entry isn't one of the user's", async () => {
    fakeLogBackend({ profile: testerProfile });

    await renderRouter("./app", { initialUrl: `/edit-entry?id=99&date=${today}` });

    expect(await screen.findByText("This entry is no longer in your log.")).toBeVisible();
  });

  it("deletes the entry once confirmed", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, entries: [createOatsForBreakfast(), createChickenForLunch()] });
    const user = await openToday();
    await openEntry(user, "Lunch", "Chicken breast");

    await user.press(screen.getByRole("button", { name: "Delete entry" }));
    const dialog = screen.getByLabelText("Delete entry?");
    expect(within(dialog).getByText("Chicken breast will be removed from Lunch.")).toBeVisible();
    await user.press(within(dialog).getByRole("button", { name: "Delete" }));

    const lunch = await screen.findByLabelText("Lunch meal");
    expect(await within(lunch).findByText("Nothing logged yet")).toBeVisible();
    expect(within(lunch).queryByRole("button", { name: /^Chicken breast/ })).toBeNull();
    expect(backend.requests.find(({ method }) => method === "DELETE")?.path).toBe("/log/entries/2");
  });

  it("keeps the entry when the deletion is cancelled", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, entries: [createChickenForLunch()] });
    const user = await openToday();
    await openEntry(user, "Lunch", "Chicken breast");

    await user.press(screen.getByRole("button", { name: "Delete entry" }));
    await user.press(within(screen.getByLabelText("Delete entry?")).getByRole("button", { name: "Cancel" }));

    expect(screen.queryByLabelText("Delete entry?")).toBeNull();
    expect(screen.getByRole("header", { name: "Edit entry" })).toBeVisible();
    expect(backend.requests.some(({ method }) => method === "DELETE")).toBe(false);
  });

  it("closes with Cancel without changing anything", async () => {
    const backend = fakeLogBackend({ profile: testerProfile, entries: [createChickenForLunch()] });
    const user = await openToday();
    await openEntry(user, "Lunch", "Chicken breast");

    await typeAmount(user, "500");
    await user.press(screen.getByRole("button", { name: "Cancel" }));

    const lunch = await screen.findByLabelText("Lunch meal");
    expect(await within(lunch).findByText("240 kcal")).toBeVisible();
    expect(backend.requests.some(({ method }) => method === "PATCH")).toBe(false);
  });

  it("shows and edits an entry in oz in imperial units, keeping its grams when the amount is left as shown", async () => {
    const backend = fakeLogBackend({ profile: { ...testerProfile, units: "imperial" }, entries: [createChickenForLunch()] });
    const user = await openToday();
    await openEntry(user, "Lunch", "Chicken breast");

    expect(screen.getByLabelText("Amount")).toHaveDisplayValue("5.3");
    expect(screen.getByRole("radio", { name: "oz" })).toBeChecked();
    await user.press(screen.getByRole("radio", { name: "Dinner" }));
    await user.press(screen.getByRole("button", { name: "Save" }));

    await within(await screen.findByLabelText("Dinner meal")).findByText("240 kcal");
    expect(backend.requests.find(({ method }) => method === "PATCH")?.body).toEqual({ meal: "dinner" });
  });
});
