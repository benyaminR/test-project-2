import type { FastifyInstance } from "fastify";
import {
  type EntryUnit,
  type Food,
  type LogDate,
  type Meal,
  type NewLogEntry,
  type Nutrients,
  type Profile,
  type SignupRequest,
  addDays,
  nutrientKeys,
  sessionResponseSchema,
} from "@plate/shared";

// The test accounts of `.project-flow/test-setup.md`, each with its profile.
const testAccounts: { account: SignupRequest; profile: Profile }[] = [
  {
    account: { email: "tester@example.com", password: "testpass123" },
    profile: { sex: "female", age: 30, heightCm: 165, weightKg: 60, activityLevel: "moderate", weightGoal: "keep", units: "metric" },
  },
  {
    account: { email: "spare@example.com", password: "sparepass123" },
    profile: { sex: "male", age: 40, heightCm: 180, weightKg: 80, activityLevel: "light", weightGoal: "keep", units: "metric" },
  },
];

// A seeded food from its nutrients per 100 g; any nutrient not given is 0.
function createSeedFood(fdcId: number, name: string, perHundredGrams: Partial<Nutrients>, serving: Food["serving"] = null): Food {
  const nutrientsPerGram = Object.fromEntries(nutrientKeys.map((key) => [key, (perHundredGrams[key] ?? 0) / 100])) as Nutrients;
  return { fdcId, name, brand: null, nutrientsPerGram, serving };
}

const seedFoods = {
  oats: createSeedFood(173904, "Oats", { calories: 380, protein: 13.2, carbs: 67.7, fat: 6.5, fiber: 10.1, iron: 4.3, magnesium: 138 }, { label: "½ cup", grams: 40 }),
  chickenBreast: createSeedFood(171477, "Chicken breast", { calories: 160, protein: 31, fat: 3.6, sodium: 74, potassium: 256, zinc: 1 }),
  banana: createSeedFood(173944, "Bananas, raw", { calories: 89, protein: 1.1, carbs: 22.8, fat: 0.3, fiber: 2.6, sugar: 12.2, potassium: 358, vitaminC: 8.7 }, { label: "1 medium", grams: 118 }),
  greekYogurt: createSeedFood(170903, "Greek yogurt, plain", { calories: 59, protein: 10.2, carbs: 3.6, fat: 0.4, sugar: 3.2, calcium: 110, vitaminB12: 0.8 }, { label: "1 container", grams: 170 }),
  brownRice: createSeedFood(169704, "Brown rice, cooked", { calories: 123, protein: 2.7, carbs: 25.6, fat: 1, fiber: 1.6, magnesium: 39 }),
  broccoli: createSeedFood(170379, "Broccoli", { calories: 35, protein: 2.4, carbs: 7.2, fat: 0.4, fiber: 3.3, vitaminC: 64.9, vitaminK: 141, folate: 108 }),
  salmon: createSeedFood(175168, "Salmon, cooked", { calories: 206, protein: 22.1, fat: 12.4, saturatedFat: 2.5, sodium: 61, vitaminD: 13.1, vitaminB12: 2.8 }),
  almonds: createSeedFood(170567, "Almonds", { calories: 579, protein: 21.2, carbs: 21.6, fat: 49.9, fiber: 12.5, vitaminE: 25.6, magnesium: 270, calcium: 269 }),
  egg: createSeedFood(171287, "Egg, whole", { calories: 143, protein: 12.6, carbs: 0.7, fat: 9.5, saturatedFat: 3.1, sodium: 142, vitaminA: 160, vitaminD: 2 }, { label: "1 large", grams: 50 }),
};

type SeedEntry = [Meal, keyof typeof seedFoods, EntryUnit, number];

// The main test account's log: today, then each of the 6 days before it.
const todayEntries: SeedEntry[] = [
  ["breakfast", "oats", "grams", 80],
  ["lunch", "chickenBreast", "grams", 150],
];

const earlierDaysEntries: SeedEntry[][] = [
  [["breakfast", "greekYogurt", "servings", 1], ["breakfast", "banana", "servings", 1], ["lunch", "chickenBreast", "grams", 150], ["lunch", "brownRice", "grams", 200], ["dinner", "salmon", "grams", 150]],
  [["breakfast", "egg", "servings", 2], ["lunch", "brownRice", "grams", 180], ["dinner", "chickenBreast", "grams", 180], ["snacks", "almonds", "grams", 30]],
  [["breakfast", "oats", "servings", 2], ["lunch", "salmon", "grams", 120], ["lunch", "broccoli", "grams", 150], ["snacks", "banana", "servings", 1]],
  [["breakfast", "greekYogurt", "servings", 1], ["lunch", "chickenBreast", "grams", 200], ["dinner", "brownRice", "grams", 150], ["dinner", "broccoli", "grams", 100]],
  [["breakfast", "egg", "servings", 3], ["lunch", "oats", "grams", 60], ["dinner", "salmon", "grams", 180], ["snacks", "almonds", "grams", 25]],
  [["breakfast", "oats", "grams", 70], ["breakfast", "banana", "servings", 1], ["lunch", "chickenBreast", "grams", 150], ["snacks", "greekYogurt", "servings", 1]],
];

function expectStatus(response: { statusCode: number; body: string }, statusCode: number, what: string) {
  if (response.statusCode !== statusCode) {
    throw new Error(`${what} answered ${response.statusCode}: ${response.body}`);
  }
}

// Creates the test accounts through the routes, as the app would, with the main account's log for
// `today` and the 6 days before it; returns each account's session token.
export async function seedTestData(app: FastifyInstance, today: LogDate): Promise<Map<string, string>> {
  const tokens = new Map<string, string>();
  for (const { account, profile } of testAccounts) {
    const signup = await app.inject({ method: "POST", url: "/auth/signup", payload: account });
    expectStatus(signup, 201, `Signing up ${account.email}`);
    const { token } = sessionResponseSchema.parse(signup.json());
    tokens.set(account.email, token);

    const headers = { authorization: `Bearer ${token}` };
    const saved = await app.inject({ method: "PUT", url: "/profile", headers, payload: profile });
    expectStatus(saved, 200, `Setting the profile of ${account.email}`);
  }

  const headers = { authorization: `Bearer ${tokens.get("tester@example.com")}` };
  const days: [LogDate, SeedEntry[]][] = [
    [today, todayEntries],
    ...earlierDaysEntries.map((entries, index): [LogDate, SeedEntry[]] => [addDays(today, -(index + 1)), entries]),
  ];
  for (const [date, entries] of days) {
    for (const [meal, food, unit, quantity] of entries) {
      const payload: NewLogEntry = { date, meal, food: seedFoods[food], unit, quantity };
      const logged = await app.inject({ method: "POST", url: "/log/entries", headers, payload });
      expectStatus(logged, 201, `Logging ${seedFoods[food].name} on ${date}`);
    }
  }
  return tokens;
}
