import { userEvent } from "@testing-library/react-native";
import { renderRouter, screen, within } from "expo-router/testing-library";
import { type GoalOverrides, type Profile, calculateGoals, noGoalOverrides } from "@plate/shared";
import { type FakeRequest, fakeBackend } from "./support/fake-backend";
import { createEmptyDayLog } from "./support/fake-log-backend";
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

// A backend holding one account's profile and goal overrides, answering as the real routes do.
// While `isDown`, it answers 500 to everything.
function fakeProfileBackend(start: { profile?: Profile; overrides?: GoalOverrides; isDown?: boolean } = {}) {
  let profile = start.profile;
  let overrides = start.overrides ?? noGoalOverrides;
  let isDown = start.isDown ?? false;
  const requests = fakeBackend((request: FakeRequest) => {
    if (isDown) return { status: 500 };
    if (request.method === "GET" && request.path.startsWith("/log?")) {
      return { status: 200, body: createEmptyDayLog(new URL(request.url).searchParams.get("date")) };
    }
    const route = `${request.method} ${request.path}`;
    switch (route) {
      case "POST /auth/signup":
        return { status: 201, body: { token: "new-token", email: "new1@example.com" } };
      case "POST /auth/login":
        return { status: 200, body: { token: "tester-token", email: "tester@example.com" } };
      case "GET /profile":
        return profile ? { status: 200, body: profile } : { status: 404, body: { error: "no_profile" } };
      case "PUT /profile":
        profile = request.body as Profile;
        return { status: 200, body: profile };
      case "GET /goals":
        return profile ? { status: 200, body: calculateGoals(profile, overrides) } : { status: 404, body: { error: "no_profile" } };
      case "PUT /goals":
        overrides = request.body as GoalOverrides;
        return profile ? { status: 200, body: calculateGoals(profile, overrides) } : { status: 404 };
      default:
        return { status: 204 };
    }
  });
  return {
    requests,
    saved: () => profile,
    savedOverrides: () => overrides,
    comeBackUp: () => {
      isDown = false;
    },
  };
}

function keepSession() {
  secureStoreItems.set("session", JSON.stringify({ token: "tester-token", email: "tester@example.com" }));
}

function renderApp() {
  return renderRouter("./app", { initialUrl: "/" });
}

beforeEach(() => {
  secureStoreItems.clear();
  jest.clearAllMocks();
});

async function fillProfileSetup(user: ReturnType<typeof userEvent.setup>) {
  await user.press(await screen.findByRole("radio", { name: /^Female/ }));
  await user.clear(screen.getByLabelText("Age"));
  await user.type(screen.getByLabelText("Age"), "30");
  await user.press(screen.getByRole("button", { name: "Next" }));

  await user.type(await screen.findByLabelText("Height"), "165");
  await user.type(screen.getByLabelText("Weight"), "60");
  await user.press(screen.getByRole("button", { name: "Next" }));

  await user.press(await screen.findByRole("radio", { name: /Moderate/ }));
  await user.press(screen.getByRole("button", { name: "Next" }));

  await user.press(await screen.findByRole("radio", { name: /Keep weight/ }));
}

describe("Set up your profile", () => {
  it("comes after signing up, and opens Today once filled", async () => {
    const account = fakeProfileBackend();
    const user = userEvent.setup();
    await renderApp();

    await user.press(await screen.findByText("Sign up"));
    await user.type(await screen.findByLabelText("Email"), "new1@example.com");
    await user.type(screen.getByLabelText("Password"), "longenough");
    await user.press(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Set up your profile")).toBeVisible();
    expect(screen.queryByRole("header", { name: "Today" })).toBeNull();

    await fillProfileSetup(user);
    expect(screen.getByText("2,046 kcal")).toBeVisible();
    expect(screen.getByText("Protein 108 g")).toBeVisible();
    expect(screen.getByText("Carbs 276 g")).toBeVisible();
    expect(screen.getByText("Fat 57 g")).toBeVisible();
    await user.press(screen.getByRole("button", { name: "Start tracking" }));

    expect(await screen.findByRole("header", { name: "Today" })).toBeVisible();
    expect(account.saved()).toEqual(testerProfile);
  });

  it("opens a Today that has loaded, with the calorie ring and the meals' Add buttons, right after setup", async () => {
    fakeProfileBackend();
    const user = userEvent.setup();
    await renderApp();

    await user.press(await screen.findByText("Sign up"));
    await user.type(await screen.findByLabelText("Email"), "new1@example.com");
    await user.type(screen.getByLabelText("Password"), "longenough");
    await user.press(screen.getByRole("button", { name: "Create account" }));
    await fillProfileSetup(user);
    await user.press(screen.getByRole("button", { name: "Start tracking" }));

    expect(await screen.findByLabelText("Calories left")).toBeVisible();
    expect(screen.getByText("2,046")).toBeVisible();
    for (const meal of ["Breakfast", "Lunch", "Dinner", "Snacks"]) {
      expect(await screen.findByRole("button", { name: `Add your ${meal.toLowerCase()}` })).toBeVisible();
    }
  });

  it("comes after logging in to an account without a profile", async () => {
    fakeProfileBackend();
    const user = userEvent.setup();
    await renderApp();

    await user.type(await screen.findByLabelText("Email"), "tester@example.com");
    await user.type(screen.getByLabelText("Password"), "testpass123");
    await user.press(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Set up your profile")).toBeVisible();
    expect(screen.queryByRole("header", { name: "Today" })).toBeNull();
  });

  it("does not come for an account that has a profile", async () => {
    keepSession();
    fakeProfileBackend({ profile: testerProfile });

    await renderApp();

    expect(await screen.findByRole("header", { name: "Today" })).toBeVisible();
    expect(screen.queryByText("Set up your profile")).toBeNull();
  });

  it("refuses an age under 18", async () => {
    keepSession();
    fakeProfileBackend();
    const user = userEvent.setup();
    await renderApp();

    await user.clear(await screen.findByLabelText("Age"));
    await user.type(screen.getByLabelText("Age"), "17");
    await user.press(await screen.findByRole("radio", { name: /^Female/ }));

    expect(screen.getByText("Enter an age from 18 to 99")).toBeVisible();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("takes height in ft-in and weight in lb when imperial is chosen, and stores metric", async () => {
    keepSession();
    const account = fakeProfileBackend();
    const user = userEvent.setup();
    await renderApp();

    await user.press(await screen.findByRole("radio", { name: /^Male/ }));
    await user.press(screen.getByRole("button", { name: "Next" }));
    await user.type(await screen.findByLabelText("Height"), "180");
    await user.type(screen.getByLabelText("Weight"), "80");
    await user.press(screen.getByRole("button", { name: "Next" }));
    await user.press(await screen.findByRole("radio", { name: /Moderate/ }));
    await user.press(screen.getByRole("button", { name: "Next" }));
    await user.press(await screen.findByRole("radio", { name: /Keep weight/ }));
    await user.press(screen.getByRole("radio", { name: "Imperial" }));
    await user.press(screen.getByRole("button", { name: "Back" }));
    await user.press(screen.getByRole("button", { name: "Back" }));

    // 180 cm is 5 ft 11 in, 80 kg is 176.4 lb.
    expect(await screen.findByLabelText("Height, feet")).toHaveDisplayValue("5");
    expect(screen.getByLabelText("Height, inches")).toHaveDisplayValue("11");
    expect(screen.getByLabelText("Weight")).toHaveDisplayValue("176.4");
    await user.clear(screen.getByLabelText("Height, inches"));
    await user.type(screen.getByLabelText("Height, inches"), "10");
    await user.clear(screen.getByLabelText("Weight"));
    await user.type(screen.getByLabelText("Weight"), "140");
    await user.press(screen.getByRole("button", { name: "Next" }));
    await user.press(await screen.findByRole("button", { name: "Next" }));
    await user.press(await screen.findByRole("button", { name: "Start tracking" }));

    await screen.findByRole("header", { name: "Today" });
    expect(account.saved()).toEqual({ ...testerProfile, sex: "male", heightCm: 177.8, weightKg: 63.5, units: "imperial" });
  });

  it("keeps the typed height and weight when imperial is chosen and they are left as shown", async () => {
    keepSession();
    const account = fakeProfileBackend();
    const user = userEvent.setup();
    await renderApp();

    await fillProfileSetup(user);
    await user.press(screen.getByRole("radio", { name: "Imperial" }));
    // 165 cm shows as 5 ft 5 in, which is 165.1 cm: the typed 165 must stay.
    expect(screen.getByText("2,046 kcal")).toBeVisible();
    await user.press(screen.getByRole("button", { name: "Start tracking" }));

    await screen.findByRole("header", { name: "Today" });
    expect(account.saved()).toEqual({ ...testerProfile, units: "imperial" });
  });

  it("shows neither Set up your profile nor Today when the profile can't be read, and tries again", async () => {
    keepSession();
    const account = fakeProfileBackend({ profile: testerProfile, isDown: true });
    const user = userEvent.setup();
    await renderApp();

    expect(await screen.findByText("Your profile couldn't be loaded.")).toBeVisible();
    expect(screen.queryByRole("header", { name: "Today" })).toBeNull();
    expect(screen.queryByText("Set up your profile")).toBeNull();

    account.comeBackUp();
    await user.press(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("header", { name: "Today" })).toBeVisible();
  });
});

async function openSettings(user: ReturnType<typeof userEvent.setup>) {
  await renderApp();
  await user.press(await screen.findByRole("button", { name: /Settings/ }));
}

describe("Settings: Profile", () => {
  it("changes the weight, which updates the calculated goals", async () => {
    keepSession();
    const account = fakeProfileBackend({ profile: testerProfile });
    const user = userEvent.setup();
    await openSettings(user);

    expect(await screen.findByText("Female, 30, 60 kg")).toBeVisible();
    await user.press(screen.getByRole("button", { name: /Profile/ }));
    const weight = await screen.findByLabelText("Weight");
    expect(weight).toHaveDisplayValue("60");
    expect(screen.getByLabelText("Height")).toHaveDisplayValue("165");
    await user.clear(weight);
    await user.type(weight, "70");
    await user.press(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Female, 30, 70 kg")).toBeVisible();
    expect(account.saved()).toEqual({ ...testerProfile, weightKg: 70 });
    expect(await screen.findByText("2,201 kcal")).toBeVisible();
  });
});

describe("Settings: Units", () => {
  it("shows height in ft-in and weight in lb once imperial, and saves metric", async () => {
    keepSession();
    const account = fakeProfileBackend({ profile: testerProfile });
    const user = userEvent.setup();
    await openSettings(user);

    await user.press(await screen.findByRole("radio", { name: "Imperial" }));
    expect(await screen.findByText("Female, 30, 132.3 lb")).toBeVisible();
    expect(account.saved()?.units).toBe("imperial");

    await user.press(screen.getByRole("button", { name: /Profile/ }));
    expect(await screen.findByLabelText("Height, feet")).toHaveDisplayValue("5");
    expect(screen.getByLabelText("Height, inches")).toHaveDisplayValue("5");
    expect(screen.getByLabelText("Weight")).toHaveDisplayValue("132.3");
    await user.clear(screen.getByLabelText("Weight"));
    await user.type(screen.getByLabelText("Weight"), "140");
    await user.press(screen.getByRole("button", { name: "Save" }));

    await screen.findByText("Female, 30, 140 lb");
    expect(account.saved()).toEqual({ ...testerProfile, weightKg: 63.5, units: "imperial" });
  });
});

describe("Settings: Daily goals", () => {
  async function openDailyGoals(user: ReturnType<typeof userEvent.setup>) {
    await openSettings(user);
    await user.press(await screen.findByRole("button", { name: /Daily goals/ }));
    await screen.findByLabelText("Calories");
  }

  function getTargetCard(name: string) {
    return within(screen.getByTestId(`target-${name}`));
  }

  it("shows each target with its calculated value", async () => {
    keepSession();
    fakeProfileBackend({ profile: testerProfile });
    const user = userEvent.setup();
    await openDailyGoals(user);

    expect(screen.getByLabelText("Calories")).toHaveDisplayValue("2046");
    expect(screen.getByLabelText("Protein")).toHaveDisplayValue("108");
    expect(screen.getByLabelText("Carbs")).toHaveDisplayValue("276");
    expect(screen.getByLabelText("Fat")).toHaveDisplayValue("57");
    expect(getTargetCard("calories").getByText("Calculated: 2,046 kcal")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Use calculated" })).toBeNull();
  });

  it("overrides calories, which changes the calculated fat and carbs", async () => {
    keepSession();
    const account = fakeProfileBackend({ profile: testerProfile });
    const user = userEvent.setup();
    await openDailyGoals(user);

    await user.clear(screen.getByLabelText("Calories"));
    await user.type(screen.getByLabelText("Calories"), "2500");

    expect(getTargetCard("fat").getByText("Calculated: 69 g")).toBeVisible();
    expect(getTargetCard("carbs").getByText("Calculated: 361 g")).toBeVisible();
    expect(screen.getByLabelText("Fat")).toHaveDisplayValue("69");
    await user.press(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("2,500 kcal")).toBeVisible();
    expect(account.savedOverrides()).toEqual({ ...noGoalOverrides, calories: 2500 });
  });

  it("brings an overridden target back with Use calculated", async () => {
    keepSession();
    const account = fakeProfileBackend({ profile: testerProfile, overrides: { ...noGoalOverrides, protein: 120 } });
    const user = userEvent.setup();
    await openDailyGoals(user);

    expect(screen.getByLabelText("Protein")).toHaveDisplayValue("120");
    expect(getTargetCard("protein").getByText("Calculated: 108 g")).toBeVisible();
    await user.press(getTargetCard("protein").getByRole("button", { name: "Use calculated" }));
    expect(screen.getByLabelText("Protein")).toHaveDisplayValue("108");
    await user.press(screen.getByRole("button", { name: "Save" }));

    await screen.findByRole("header", { name: "Settings" });
    expect(account.savedOverrides()).toEqual(noGoalOverrides);
  });
});
