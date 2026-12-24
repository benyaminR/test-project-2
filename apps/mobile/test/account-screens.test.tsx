import { userEvent } from "@testing-library/react-native";
import { renderRouter, screen } from "expo-router/testing-library";
import { type Profile, calculateGoals, noGoalOverrides } from "@plate/shared";
import { type FakeRequest, fakeBackend } from "./support/fake-backend";
import { createEmptyDayLog } from "./support/fake-log-backend";
import { secureStoreItems } from "./support/fake-secure-store";

jest.mock("expo-secure-store", () => jest.requireActual("./support/fake-secure-store").fakeSecureStore);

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

async function openSettings() {
  const user = userEvent.setup();
  await renderRouter("./app", { initialUrl: "/" });
  await user.press(await screen.findByRole("button", { name: /Settings/ }));
  return user;
}

beforeEach(() => {
  secureStoreItems.clear();
  jest.clearAllMocks();
  keepSession("kept-token", "tester@example.com");
});

describe("changing the password", () => {
  async function openChangePassword() {
    const user = await openSettings();
    await user.press(await screen.findByRole("button", { name: "Change password" }));
    await screen.findByRole("header", { name: "Change password" });
    return user;
  }

  async function fillIn(user: ReturnType<typeof userEvent.setup>, current: string, next: string, confirm: string) {
    await user.type(screen.getByLabelText("Current password"), current);
    await user.type(screen.getByLabelText("New password"), next);
    await user.type(screen.getByLabelText("Confirm new password"), confirm);
    await user.press(screen.getByRole("button", { name: "Save" }));
  }

  it("sends the current and new password, stays logged in and goes back to Settings", async () => {
    const requests = fakeSetUpBackend(() => ({ status: 204 }));
    const user = await openChangePassword();

    await fillIn(user, "testpass123", "newpass456", "newpass456");

    expect(await screen.findByRole("header", { name: "Settings" })).toBeVisible();
    expect(requests.filter((request) => !isBackgroundRead(request))).toEqual([
      expect.objectContaining<Partial<FakeRequest>>({
        method: "PUT",
        path: "/me/password",
        headers: expect.objectContaining({ Authorization: "Bearer kept-token" }),
        body: { currentPassword: "testpass123", newPassword: "newpass456" },
      }),
    ]);
    expect(secureStoreItems.get("session")).toContain("kept-token");
  });

  it("confirms the change with \"Password changed\" on Settings, still logged in", async () => {
    fakeSetUpBackend(() => ({ status: 204 }));
    const user = await openChangePassword();
    expect(screen.queryByText("Password changed")).toBeNull();

    await fillIn(user, "testpass123", "newpass456", "newpass456");

    expect(await screen.findByRole("header", { name: "Settings" })).toBeVisible();
    expect(await screen.findByText("Password changed")).toBeVisible();
    expect(screen.queryByRole("header", { name: "Change password" })).toBeNull();
    expect(secureStoreItems.get("session")).toContain("kept-token");
  });

  it("shows that the current password is wrong, and stays logged in", async () => {
    fakeSetUpBackend(() => ({ status: 403, body: { error: "wrong_password" } }));
    const user = await openChangePassword();

    await fillIn(user, "wrongpass123", "newpass456", "newpass456");

    expect(await screen.findByText("Current password is wrong")).toBeVisible();
    expect(screen.getByRole("header", { name: "Change password" })).toBeVisible();
    expect(secureStoreItems.has("session")).toBe(true);
  });

  it("asks for at least 8 characters, without calling the backend", async () => {
    const requests = fakeSetUpBackend(() => ({ status: 500 }));
    const user = await openChangePassword();

    await fillIn(user, "testpass123", "1234567", "1234567");

    expect(await screen.findByText("At least 8 characters.")).toBeVisible();
    expect(requests.filter((request) => !isBackgroundRead(request))).toEqual([]);
  });

  it("asks for the same new password twice, without calling the backend", async () => {
    const requests = fakeSetUpBackend(() => ({ status: 500 }));
    const user = await openChangePassword();

    await fillIn(user, "testpass123", "newpass456", "newpass789");

    expect(await screen.findByText("Passwords don't match.")).toBeVisible();
    expect(requests.filter((request) => !isBackgroundRead(request))).toEqual([]);
  });
});

describe("deleting the account", () => {
  async function confirmDelete(password: string) {
    const user = await openSettings();
    await user.press(await screen.findByRole("button", { name: "Delete account" }));
    expect(await screen.findByText("Delete account?")).toBeVisible();
    await user.type(screen.getByLabelText("Password"), password);
    await user.press(screen.getByRole("button", { name: "Delete" }));
    return user;
  }

  it("sends the password, drops the token and shows Sign up", async () => {
    const requests = fakeSetUpBackend(() => ({ status: 204 }));

    await confirmDelete("testpass123");

    expect(await screen.findByRole("button", { name: "Create account" })).toBeVisible();
    expect(requests.filter((request) => !isBackgroundRead(request))).toEqual([
      expect.objectContaining<Partial<FakeRequest>>({
        method: "DELETE",
        path: "/me",
        headers: expect.objectContaining({ Authorization: "Bearer kept-token" }),
        body: { password: "testpass123" },
      }),
    ]);
    expect(secureStoreItems.has("session")).toBe(false);
  });

  it("shows that the password is wrong, and stays logged in", async () => {
    fakeSetUpBackend(() => ({ status: 403, body: { error: "wrong_password" } }));

    await confirmDelete("wrongpass123");

    expect(await screen.findByText("Wrong password")).toBeVisible();
    expect(secureStoreItems.has("session")).toBe(true);
  });

  it("deletes nothing when cancelled", async () => {
    const requests = fakeSetUpBackend(() => ({ status: 204 }));
    const user = await openSettings();

    await user.press(await screen.findByRole("button", { name: "Delete account" }));
    await user.press(await screen.findByRole("button", { name: "Cancel" }));

    expect(screen.queryByText("Delete account?")).toBeNull();
    expect(requests.filter((request) => !isBackgroundRead(request))).toEqual([]);
    expect(secureStoreItems.has("session")).toBe(true);
  });
});
