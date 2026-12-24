import {
  type Food,
  type LogEntry,
  type LogEntryChange,
  type NewLogEntry,
  type Nutrients,
  type Profile,
  calculateEntryGrams,
  calculateGoals,
  mealSchema,
  noGoalOverrides,
  addDays,
  scaleNutrients,
  sumNutrients,
} from "@plate/shared";
import { type FakeRequest, fakeBackend } from "./fake-backend";

export const noNutrients: Nutrients = {
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
  sugar: 0,
  saturatedFat: 0,
  sodium: 0,
  potassium: 0,
  calcium: 0,
  iron: 0,
  magnesium: 0,
  zinc: 0,
  vitaminA: 0,
  vitaminC: 0,
  vitaminD: 0,
  vitaminE: 0,
  vitaminK: 0,
  vitaminB12: 0,
  folate: 0,
};

type Answer = { status: number; body?: unknown };

// An entry the fake backend starts with or is sent; logged now unless it says when.
export type StartEntry = Omit<LogEntry, "id" | "nutrients" | "loggedAt"> & { loggedAt?: string };

// What `GET /log?date=` answers for a day with nothing logged.
export function createEmptyDayLog(date: string | null) {
  return { date, meals: mealSchema.options.map((meal) => ({ meal, entries: [], totals: noNutrients })), totals: noNutrients };
}

// A backend holding one account with its profile and its log, answering the log routes as the
// real ones do (Recent foods from the entries, newest first); USDA search answers `foods`, and details give each food by its id.
export function fakeLogBackend({
  profile,
  entries: startEntries = [],
  foods = [],
  goalsFailures = 0,
  isSearchDown = false,
}: {
  profile: Profile;
  entries?: StartEntry[];
  foods?: Food[];
  // How many reads of the goals fail before they answer.
  goalsFailures?: number;
  // When true, USDA search answers 502 as when the backend can't reach USDA.
  isSearchDown?: boolean;
}) {
  let nextId = 1;
  let goalsFailuresLeft = goalsFailures;
  const entries: LogEntry[] = [];

  function addEntry(entry: StartEntry): LogEntry {
    const added = {
      loggedAt: new Date().toISOString(),
      ...entry,
      id: nextId++,
      nutrients: scaleNutrients(entry.food.nutrientsPerGram, entry.grams),
    };
    entries.push(added);
    return added;
  }

  for (const entry of startEntries) addEntry(entry);

  const requests = fakeBackend((request: FakeRequest): Answer => {
    const url = new URL(request.url);
    const route = `${request.method} ${url.pathname}`;
    if (route === "GET /profile") return { status: 200, body: profile };
    if (route === "GET /goals" && goalsFailuresLeft > 0) {
      goalsFailuresLeft -= 1;
      return { status: 500 };
    }
    if (route === "GET /goals") return { status: 200, body: calculateGoals(profile, noGoalOverrides) };
    if (route === "GET /foods/search" && isSearchDown) return { status: 502, body: { error: "usda_unavailable" } };
    if (route === "GET /foods/search") return { status: 200, body: { foods } };
    if (request.method === "GET" && url.pathname.startsWith("/foods/")) {
      const food = foods.find(({ fdcId }) => `/foods/${fdcId}` === url.pathname);
      return food ? { status: 200, body: food } : { status: 404, body: { error: "food_not_found" } };
    }
    if (route === "GET /log") {
      const date = url.searchParams.get("date");
      const dayEntries = entries.filter((entry) => entry.date === date);
      const meals = mealSchema.options.map((meal) => {
        const mealEntries = dayEntries.filter((entry) => entry.meal === meal);
        return { meal, entries: mealEntries, totals: sumNutrients(mealEntries.map((entry) => entry.nutrients)) };
      });
      return { status: 200, body: { date, meals, totals: sumNutrients(dayEntries.map((entry) => entry.nutrients)) } };
    }
    if (route === "GET /recent-foods") {
      const newestFirst = [...entries].sort((first, second) => second.id - first.id);
      const recent = newestFirst.filter((entry, index) => newestFirst.findIndex(({ food }) => food.fdcId === entry.food.fdcId) === index);
      const recentFoods = recent.slice(0, 20).map(({ food, unit, quantity, grams }) => ({ food, unit, quantity, grams }));
      return { status: 200, body: { foods: recentFoods } };
    }
    if (route === "GET /summary") {
      const from = url.searchParams.get("from") ?? "";
      const to = url.searchParams.get("to") ?? "";
      const days = [];
      for (let date = from; date <= to; date = addDays(date, 1)) {
        const { calories, protein, carbs, fat } = sumNutrients(
          entries.filter((entry) => entry.date === date).map((entry) => entry.nutrients),
        );
        days.push({ date, calories, protein, carbs, fat });
      }
      return { status: 200, body: { days } };
    }
    if (route === "POST /log/entries") {
      const { food, unit, quantity, ...rest } = request.body as NewLogEntry;
      const grams = calculateEntryGrams(unit, quantity, food.serving);
      if (grams === null) return { status: 400, body: { error: "invalid_entry" } };
      return { status: 201, body: addEntry({ ...rest, food, unit, quantity, grams }) };
    }
    const entryIndex = entries.findIndex(({ id }) => `/log/entries/${id}` === url.pathname);
    const entry = entries[entryIndex];
    if (request.method === "PATCH" && entry !== undefined) {
      const { meal = entry.meal, unit = entry.unit, quantity = entry.quantity } = request.body as LogEntryChange;
      const grams = calculateEntryGrams(unit, quantity, entry.food.serving);
      if (grams === null) return { status: 400, body: { error: "invalid_entry" } };
      const changed = { ...entry, meal, unit, quantity, grams, nutrients: scaleNutrients(entry.food.nutrientsPerGram, grams) };
      entries[entryIndex] = changed;
      return { status: 200, body: changed };
    }
    if (request.method === "DELETE" && entry !== undefined) {
      entries.splice(entryIndex, 1);
      return { status: 204 };
    }
    return { status: 404, body: { error: "entry_not_found" } };
  });

  return { requests, entries };
}
