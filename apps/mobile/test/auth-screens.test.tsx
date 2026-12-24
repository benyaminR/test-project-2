import { userEvent } from "@testing-library/react-native";
import { renderRouter, screen } from "expo-router/testing-library";
import { type Profile, calculateGoals, noGoalOverrides } from "@plate/shared";
import { type FakeRequest, fakeBackend } from "./support/fake-backend";
import { createEmptyDayLog } from "./support/fake-log-backend";
import { fakeSecureStore, secureStoreItems } from "./support/fake-secure-store";

jest.mock("expo-secure-store", () => jest.requireActual("./support/fake-secure-store").fakeSecureStore);

// The real routes of `app/`; Jest runs from `apps/mobile`.
function renderApp() {
  return renderRouter("./app", { initialUrl: "/" });
}

function keepSession(token: string, email: string) {
  secureStoreItems.set("session", JSON.stringify({ token, email }));
}

const testerProfile: Profile = {
  sex: "female",
  age: 30,
  heightCm: 165,
  weightKg: 60,
  activityLevel: "moderate",
  weightGoal: "keep",
  units: "metric",
};

// What the app reads on its own once logged in: the profile, the goals and Today's log.
function isBackgroundRead(request: FakeRequest): boolean {
  return (
    request.method === "GET" &&
    (request.path === "/profile" || request.path === "/goals" || request.path.startsWith("/log?"))
  );
}

// A backend whose account has its profile set up, so the app goes on to Today; every other request
// gets `answer`.
function fakeSetUpBackend(answer: (request: FakeRequest) => { status: number; body?: unknown }) {
  return fakeBackend((request) => {
    if (!isBackgroundRead(request)) return answer(request);
    if (request.path.startsWith("/log?")) return { status: 200, body: createEmptyDayLog(new URL(request.url).searchParams.get("date")) };
    return { status: 200, body: request.path === "/profile" ? testerProfile : calculateGoals(testerProfile, noGoalOverrides) };
  });
}

async function fillIn(user: ReturnType<typeof userEvent.setup>, email: string, password: string) {
  await user.type(await screen.findByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), password);
}

beforeEach(() => {
  secureStoreItems.clear();
  jest.clearAllMocks();
});

describe("signing up", () => {
  it("logs the new user in and keeps the token", async () => {
    const requests = fakeSetUpBackend(() => ({ status: 201, body: { token: "new-token", email: "new1@example.com" } }));
    const user = userEvent.setup();
    await renderApp();

    await user.press(await screen.findByText("Sign up"));
    await fillIn(user, "new1@example.com", "longenough");
    await user.press(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("header", { name: "Today" })).toBeVisible();
    expect(requests.filter((request) => !isBackgroundRead(request))).toEqual([
      expect.objectContaining<Partial<FakeRequest>>({
        method: "POST",
        path: "/auth/signup",
        body: { email: "new1@example.com", password: "longenough" },
      }),
    ]);
    expect(fakeSecureStore.setItemAsync).toHaveBeenCalledWith("session", expect.stringContaining("new-token"));
  });

  it("shows that the email is already used, and stays logged out", async () => {
    fakeBackend(() => ({ status: 409, body: { error: "email_taken" } }));
    const user = userEvent.setup();
    await renderApp();

    await user.press(await screen.findByText("Sign up"));
    await fillIn(user, "tester@example.com", "longenough");
    await user.press(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText(/This email is already used/)).toBeVisible();
    expect(screen.getByTestId("warning-icon")).toBeVisible();
    expect(screen.getByRole("header", { name: "Create account" })).toBeVisible();
    expect(secureStoreItems.has("session")).toBe(false);
  });

  it("shows that the password is too short, without calling the backend", async () => {
    const requests = fakeBackend(() => ({ status: 500 }));
    const user = userEvent.setup();
    await renderApp();

    await user.press(await screen.findByText("Sign up"));
    await fillIn(user, "new1@example.com", "1234567");
    await user.press(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Password needs at least 8 characters")).toBeVisible();
    expect(screen.getByTestId("warning-icon")).toBeVisible();
    expect(requests).toEqual([]);
    expect(secureStoreItems.has("session")).toBe(false);
  });

  it("shows the password error the backend answers", async () => {
    fakeBackend(() => ({ status: 400, body: { error: "password_too_short" } }));
    const user = userEvent.setup();
    await renderApp();

    await user.press(await screen.findByText("Sign up"));
    await fillIn(user, "new1@example.com", "12345678");
    await user.press(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Password needs at least 8 characters")).toBeVisible();
  });
});

describe("logging in", () => {
  it("opens Today for the right email and password", async () => {
    const requests = fakeSetUpBackend(() => ({ status: 200, body: { token: "tester-token", email: "tester@example.com" } }));
    const user = userEvent.setup();
    await renderApp();

    await fillIn(user, "tester@example.com", "testpass123");
    await user.press(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("header", { name: "Today" })).toBeVisible();
    expect(requests[0]).toMatchObject({
      method: "POST",
      path: "/auth/login",
      body: { email: "tester@example.com", password: "testpass123" },
    });
  });

  it("shows \"Wrong email or password\" when the backend refuses", async () => {
    fakeBackend(() => ({ status: 401, body: { error: "wrong_credentials" } }));
    const user = userEvent.setup();
    await renderApp();

    await fillIn(user, "tester@example.com", "wrongpass");
    await user.press(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Wrong email or password")).toBeVisible();
    expect(screen.getByTestId("warning-icon")).toBeVisible();
    expect(screen.getByRole("button", { name: "Log in" })).toBeVisible();
    expect(secureStoreItems.has("session")).toBe(false);
  });

  it("does not blame the password when the backend fails", async () => {
    fakeBackend(() => ({ status: 500 }));
    const user = userEvent.setup();
    await renderApp();

    await fillIn(user, "tester@example.com", "testpass123");
    await user.press(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Something went wrong. Try again.")).toBeVisible();
    expect(screen.getByTestId("warning-icon")).toBeVisible();
    expect(screen.queryByText("Wrong email or password")).toBeNull();
  });
});

describe("staying logged in", () => {
  it("opens on Today when a session was kept from before", async () => {
    keepSession("kept-token", "tester@example.com");
    fakeSetUpBackend(() => ({ status: 500 }));

    await renderApp();

    expect(await screen.findByRole("header", { name: "Today" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Log in" })).toBeNull();
  });

  it("opens on Log in when nothing was kept", async () => {
    fakeBackend(() => ({ status: 500 }));

    await renderApp();

    expect(await screen.findByRole("button", { name: "Log in" })).toBeVisible();
  });

  it("has the Today, History and Settings tabs", async () => {
    keepSession("kept-token", "tester@example.com");
    fakeSetUpBackend(() => ({ status: 500 }));
    const user = userEvent.setup();
    await renderApp();

    await user.press(await screen.findByRole("button", { name: /History/ }));
    expect(await screen.findByRole("header", { name: "History" })).toBeVisible();

    await user.press(screen.getByRole("button", { name: /Settings/ }));
    expect(await screen.findByRole("header", { name: "Settings" })).toBeVisible();
    expect(screen.getByText("tester@example.com")).toBeVisible();
  });
});

describe("logging out", () => {
  async function logOutFromSettings() {
    const user = userEvent.setup();
    await renderApp();
    await user.press(await screen.findByRole("button", { name: /Settings/ }));
    await user.press(await screen.findByRole("button", { name: "Log out" }));
  }

  it("ends the session on the backend, drops the token and shows Log in", async () => {
    keepSession("kept-token", "tester@example.com");
    const requests = fakeSetUpBackend(() => ({ status: 204 }));

    await logOutFromSettings();

    expect(await screen.findByRole("button", { name: "Log in" })).toBeVisible();
    expect(requests.filter((request) => !isBackgroundRead(request))).toEqual([
      expect.objectContaining<Partial<FakeRequest>>({
        method: "POST",
        path: "/auth/logout",
        headers: { Authorization: "Bearer kept-token" },
      }),
    ]);
    expect(secureStoreItems.has("session")).toBe(false);
  });

  it("drops the token and shows Log in when the backend answers 401", async () => {
    keepSession("unknown-token", "tester@example.com");
    fakeSetUpBackend(() => ({ status: 401, body: { error: "not_logged_in" } }));

    await logOutFromSettings();

    expect(await screen.findByRole("button", { name: "Log in" })).toBeVisible();
    expect(secureStoreItems.has("session")).toBe(false);
  });
});
