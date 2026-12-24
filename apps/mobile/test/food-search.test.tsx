import { userEvent } from "@testing-library/react-native";
import { renderRouter, screen, within } from "expo-router/testing-library";
import { type Food, type Profile, calculateGoals, noGoalOverrides } from "@plate/shared";
import { type FakeRequest, fakeBackend } from "./support/fake-backend";
import { secureStoreItems } from "./support/fake-secure-store";

jest.mock("expo-secure-store", () => jest.requireActual("./support/fake-secure-store").fakeSecureStore);

const noNutrients = {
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

// 100 kcal per 2 Tbsp serving of 32 g.
const brandedBanana: Food = {
  fdcId: 2012128,
  name: "BANANA",
  brand: "BETTER'N PEANUT BUTTER",
  nutrientsPerGram: { ...noNutrients, calories: 3.125, protein: 0.125, carbs: 0.40625, fat: 0.0625 },
  serving: { label: "2 Tbsp", grams: 32 },
};

// 89 kcal per 100 g in a search, which gives no serving.
const rawBanana: Food = {
  fdcId: 173944,
  name: "Bananas, raw",
  brand: null,
  nutrientsPerGram: { ...noNutrients, calories: 0.89, protein: 0.0109, carbs: 0.2284, fat: 0.0033 },
  serving: null,
};

// Its details give a serving of 126 g: 112 kcal, protein 1.4 g, carbs 28.8 g, fat 0.4 g.
const rawBananaDetails: Food = { ...rawBanana, serving: { label: "1 NLEA serving", grams: 126 } };

// No serving at all: 85 kcal, protein 0.7 g, carbs 20.1 g, fat 0.2 g per 100 g.
const overripeBanana: Food = {
  fdcId: 1105073,
  name: "Bananas, overripe, raw",
  brand: null,
  nutrientsPerGram: { ...noNutrients, calories: 0.85, protein: 0.0073, carbs: 0.201, fat: 0.0022 },
  serving: null,
};

const searchUnavailable = { status: 502, body: { error: "usda_unavailable" } };

const testerProfile: Profile = {
  sex: "female",
  age: 30,
  heightCm: 165,
  weightKg: 60,
  activityLevel: "moderate",
  weightGoal: "keep",
  units: "metric",
};

// A backend whose account has its profile set up, so the app goes on to Today; every other request
// gets `answer`.
function fakeSetUpBackend(answer: (request: FakeRequest) => { status: number; body?: unknown }) {
  return fakeBackend((request) => {
    if (request.method !== "GET" || (request.path !== "/profile" && request.path !== "/goals")) return answer(request);
    return { status: 200, body: request.path === "/profile" ? testerProfile : calculateGoals(testerProfile, noGoalOverrides) };
  });
}

beforeEach(() => {
  secureStoreItems.clear();
  secureStoreItems.set("session", JSON.stringify({ token: "tester-token", email: "tester@example.com" }));
  jest.clearAllMocks();
});

function filterSearchRequests(requests: FakeRequest[]) {
  return requests.filter(({ path }) => path.startsWith("/foods/search"));
}

async function openAddFood(meal: string) {
  const user = userEvent.setup();
  await renderRouter("./app", { initialUrl: "/" });
  await user.press(await screen.findByRole("button", { name: `Add food to ${meal}` }));
  expect(await screen.findByRole("header", { name: `Add to ${meal}` })).toBeVisible();
  return user;
}

async function search(user: ReturnType<typeof userEvent.setup>, query: string) {
  await user.type(screen.getByLabelText("Search foods"), query);
}

describe("searching foods", () => {
  it("lists the foods found, with name, brand and kcal per serving or per 100 g", async () => {
    const requests = fakeSetUpBackend(() => ({ status: 200, body: { foods: [brandedBanana, rawBanana] } }));
    const user = await openAddFood("Breakfast");

    await search(user, "banana");

    const branded = await screen.findByRole("button", { name: /^BANANA/ });
    expect(within(branded).getByText("BETTER'N PEANUT BUTTER")).toBeVisible();
    expect(within(branded).getByText("100")).toBeVisible();
    expect(within(branded).getByText("kcal / 2 Tbsp")).toBeVisible();
    const raw = screen.getByRole("button", { name: /^Bananas, raw/ });
    expect(within(raw).getByText("89")).toBeVisible();
    expect(within(raw).getByText("kcal / 100 g")).toBeVisible();
    expect(filterSearchRequests(requests).at(-1)).toMatchObject({
      method: "GET",
      path: "/foods/search?q=banana",
      headers: { Authorization: "Bearer tester-token" },
    });
  });

  it("asks only the backend, never USDA, and sends no USDA key", async () => {
    const requests = fakeSetUpBackend(() => ({ status: 200, body: { foods: [rawBanana] } }));
    const user = await openAddFood("Lunch");

    await search(user, "banana");
    await screen.findByRole("button", { name: /^Bananas, raw/ });

    for (const request of requests) {
      expect(request.url.startsWith("http://localhost:3000/")).toBe(true);
      expect(JSON.stringify(request)).not.toMatch(/api_key|x-api-key|nal\.usda\.gov/i);
    }
  });

  it("says when nothing matches", async () => {
    fakeSetUpBackend(() => ({ status: 200, body: { foods: [] } }));
    const user = await openAddFood("Dinner");

    await search(user, "zzzz");

    expect(await screen.findByText("No foods found")).toBeVisible();
  });

  it("says when search is not available, and Try again searches again", async () => {
    let answer: { status: number; body: unknown } = searchUnavailable;
    const requests = fakeSetUpBackend(() => answer);
    const user = await openAddFood("Snacks");

    await search(user, "banana");

    expect(await screen.findByText("Food search isn't available right now. Try again.")).toBeVisible();
    const searchesBefore = filterSearchRequests(requests).length;
    answer = { status: 200, body: { foods: [rawBanana] } };
    await user.press(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("button", { name: /^Bananas, raw/ })).toBeVisible();
    expect(screen.queryByText("Food search isn't available right now. Try again.")).toBeNull();
    expect(filterSearchRequests(requests).length).toBe(searchesBefore + 1);
    expect(filterSearchRequests(requests).at(-1)?.path).toBe("/foods/search?q=banana");
  });

  it("closes with Cancel, back to Today", async () => {
    fakeSetUpBackend(() => ({ status: 200, body: { foods: [] } }));
    const user = await openAddFood("Breakfast");

    await user.press(screen.getByRole("button", { name: "Cancel" }));

    expect(await screen.findByRole("button", { name: "Add food to Breakfast" })).toBeVisible();
    expect(screen.queryByRole("header", { name: "Add to Breakfast" })).toBeNull();
  });
});

describe("the Food screen", () => {
  it("shows the food's calories and macros per serving", async () => {
    const requests = fakeSetUpBackend(({ path }) =>
      path === "/foods/173944"
        ? { status: 200, body: rawBananaDetails }
        : { status: 200, body: { foods: [brandedBanana, rawBanana] } },
    );
    const user = await openAddFood("Breakfast");
    await search(user, "banana");

    await user.press(await screen.findByRole("button", { name: /^Bananas, raw/ }));

    expect(await screen.findByRole("header", { name: "Bananas, raw" })).toBeVisible();
    expect(screen.getByText("Per 1 NLEA serving (126 g)")).toBeVisible();
    expect(screen.getByLabelText("Calories")).toHaveTextContent("112");
    expect(screen.getByLabelText("Protein")).toHaveTextContent("1.4 g");
    expect(screen.getByLabelText("Carbs")).toHaveTextContent("28.8 g");
    expect(screen.getByLabelText("Fat")).toHaveTextContent("0.4 g");
    expect(requests.at(-1)).toMatchObject({ path: "/foods/173944", headers: { Authorization: "Bearer tester-token" } });
  });

  it("shows the brand, and per 100 g when there is no serving", async () => {
    fakeSetUpBackend(({ path }) =>
      path === "/foods/1105073"
        ? { status: 200, body: { ...overripeBanana, brand: "Chiquita" } }
        : { status: 200, body: { foods: [overripeBanana] } },
    );
    const user = await openAddFood("Breakfast");
    await search(user, "banana");

    await user.press(await screen.findByRole("button", { name: /^Bananas, overripe, raw/ }));

    expect(await screen.findByRole("header", { name: "Bananas, overripe, raw" })).toBeVisible();
    expect(screen.getByText("Chiquita")).toBeVisible();
    expect(screen.getByText("Per 100 g")).toBeVisible();
    expect(screen.getByLabelText("Calories")).toHaveTextContent("85");
    expect(screen.getByLabelText("Protein")).toHaveTextContent("0.7 g");
    expect(screen.getByLabelText("Carbs")).toHaveTextContent("20.1 g");
    expect(screen.getByLabelText("Fat")).toHaveTextContent("0.2 g");
  });

  it("goes back to the results with Search", async () => {
    fakeSetUpBackend(({ path }) =>
      path === "/foods/173944"
        ? { status: 200, body: rawBananaDetails }
        : { status: 200, body: { foods: [brandedBanana, rawBanana] } },
    );
    const user = await openAddFood("Breakfast");
    await search(user, "banana");
    await user.press(await screen.findByRole("button", { name: /^Bananas, raw/ }));
    await screen.findByRole("header", { name: "Bananas, raw" });

    await user.press(screen.getByRole("button", { name: "Search" }));

    expect(await screen.findByRole("button", { name: /^BANANA/ })).toBeVisible();
  });

  it("says when the food cannot be loaded, and Try again loads it again", async () => {
    let detailsAnswer: { status: number; body: unknown } = searchUnavailable;
    fakeSetUpBackend(({ path }) =>
      path === "/foods/173944" ? detailsAnswer : { status: 200, body: { foods: [rawBanana] } },
    );
    const user = await openAddFood("Breakfast");
    await search(user, "banana");
    await user.press(await screen.findByRole("button", { name: /^Bananas, raw/ }));

    expect(await screen.findByText("Food search isn't available right now. Try again.")).toBeVisible();
    detailsAnswer = { status: 200, body: rawBananaDetails };
    await user.press(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("header", { name: "Bananas, raw" })).toBeVisible();
    expect(screen.getByLabelText("Calories")).toHaveTextContent("112");
  });

  it("says when USDA doesn't have the food, without offering Try again", async () => {
    fakeSetUpBackend(({ path }) =>
      path === "/foods/173944"
        ? { status: 404, body: { error: "food_not_found" } }
        : { status: 200, body: { foods: [rawBanana] } },
    );
    const user = await openAddFood("Breakfast");
    await search(user, "banana");
    await user.press(await screen.findByRole("button", { name: /^Bananas, raw/ }));

    expect(await screen.findByText("This food isn't in USDA FoodData Central.")).toBeVisible();
    expect(screen.queryByText("Food search isn't available right now. Try again.")).toBeNull();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });
});
