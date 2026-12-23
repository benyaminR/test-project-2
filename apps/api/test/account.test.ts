import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { openDatabase } from "../src/database";
import type { UsdaClient } from "../src/usda-client";

const fakeUsdaClient: UsdaClient = { apiKey: undefined };

describe("account routes", () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = buildApp({ database: openDatabase(":memory:"), usdaClient: fakeUsdaClient });
    await signUp("tester@example.com", "testpass123");
  });

  afterEach(async () => {
    await app.close();
  });

  function signUp(email: string, password: string) {
    return app.inject({ method: "POST", url: "/auth/signup", payload: { email, password } });
  }

  function logIn(email: string, password: string) {
    return app.inject({ method: "POST", url: "/auth/login", payload: { email, password } });
  }

  async function logInToken(): Promise<string> {
    return (await logIn("tester@example.com", "testpass123")).json().token;
  }

  function authorizeWith(token: string) {
    return { authorization: `Bearer ${token}` };
  }

  function isLoggedIn(token: string) {
    return app
      .inject({ method: "GET", url: "/profile", headers: authorizeWith(token) })
      .then((response) => response.statusCode !== 401);
  }

  function changePassword(token: string, currentPassword: string, newPassword: string) {
    return app.inject({
      method: "PUT",
      url: "/me/password",
      headers: authorizeWith(token),
      payload: { currentPassword, newPassword },
    });
  }

  function deleteAccount(token: string, password: string) {
    return app.inject({ method: "DELETE", url: "/me", headers: authorizeWith(token), payload: { password } });
  }

  describe("PUT /me/password", () => {
    it("lets the user log in with the new password only", async () => {
      const token = await logInToken();

      const response = await changePassword(token, "testpass123", "newpass456");

      expect(response.statusCode).toBe(204);
      expect((await logIn("tester@example.com", "newpass456")).statusCode).toBe(200);
      expect((await logIn("tester@example.com", "testpass123")).statusCode).toBe(401);
    });

    it("keeps this session and ends all other ones", async () => {
      const here = await logInToken();
      const elsewhere = await logInToken();

      await changePassword(here, "testpass123", "newpass456");

      expect(await isLoggedIn(here)).toBe(true);
      expect(await isLoggedIn(elsewhere)).toBe(false);
    });

    it("refuses a wrong current password and changes nothing", async () => {
      const here = await logInToken();
      const elsewhere = await logInToken();

      const response = await changePassword(here, "wrongpass123", "newpass456");

      expect(response.statusCode).toBe(403);
      expect(response.json()).toEqual({ error: "wrong_password" });
      expect((await logIn("tester@example.com", "testpass123")).statusCode).toBe(200);
      expect((await logIn("tester@example.com", "newpass456")).statusCode).toBe(401);
      expect(await isLoggedIn(elsewhere)).toBe(true);
    });

    it("refuses a new password shorter than 8 characters", async () => {
      const token = await logInToken();

      const response = await changePassword(token, "testpass123", "1234567");

      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ error: "password_too_short" });
      expect((await logIn("tester@example.com", "testpass123")).statusCode).toBe(200);
    });

    it("answers 401 without a token", async () => {
      const response = await app.inject({
        method: "PUT",
        url: "/me/password",
        payload: { currentPassword: "testpass123", newPassword: "newpass456" },
      });

      expect(response.statusCode).toBe(401);
    });
  });

  describe("DELETE /me", () => {
    it("removes the account, so logging in with it fails and its sessions answer 401", async () => {
      const here = await logInToken();
      const elsewhere = await logInToken();

      const response = await deleteAccount(here, "testpass123");

      expect(response.statusCode).toBe(204);
      expect((await logIn("tester@example.com", "testpass123")).statusCode).toBe(401);
      expect(await isLoggedIn(here)).toBe(false);
      expect(await isLoggedIn(elsewhere)).toBe(false);
    });

    it("frees the email, so it can sign up again as a new account", async () => {
      const token = await logInToken();

      await deleteAccount(token, "testpass123");

      expect((await signUp("tester@example.com", "otherpass123")).statusCode).toBe(201);
    });

    it("leaves other users alone", async () => {
      const other = (await signUp("other@example.com", "otherpass123")).json().token;
      const token = await logInToken();

      await deleteAccount(token, "testpass123");

      expect(await isLoggedIn(other)).toBe(true);
      expect((await logIn("other@example.com", "otherpass123")).statusCode).toBe(200);
    });

    it("refuses a wrong password and deletes nothing", async () => {
      const token = await logInToken();

      const response = await deleteAccount(token, "wrongpass123");

      expect(response.statusCode).toBe(403);
      expect(response.json()).toEqual({ error: "wrong_password" });
      expect(await isLoggedIn(token)).toBe(true);
      expect((await logIn("tester@example.com", "testpass123")).statusCode).toBe(200);
    });

    it("answers 401 without a token", async () => {
      const response = await app.inject({ method: "DELETE", url: "/me", payload: { password: "testpass123" } });

      expect(response.statusCode).toBe(401);
    });
  });
});
