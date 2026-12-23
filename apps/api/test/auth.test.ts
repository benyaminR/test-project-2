import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { type AppDatabase, openDatabase } from "../src/database";
import type { UsdaClient } from "../src/usda-client";

const fakeUsdaClient: UsdaClient = { apiKey: undefined };

describe("auth routes", () => {
  let app: FastifyInstance;
  let database: AppDatabase;

  beforeEach(() => {
    database = openDatabase(":memory:");
    app = buildApp({ database, usdaClient: fakeUsdaClient });
  });

  afterEach(async () => {
    await app.close();
  });

  function logIn(email: string, password: string) {
    return app.inject({ method: "POST", url: "/auth/login", payload: { email, password } });
  }

  function signUp(email: string, password: string) {
    return app.inject({ method: "POST", url: "/auth/signup", payload: { email, password } });
  }

  describe("POST /auth/signup", () => {
    it("creates the account and answers a session token", async () => {
      const response = await signUp("new1@example.com", "longenough");

      expect(response.statusCode).toBe(201);
      expect(response.json()).toEqual({ token: expect.any(String), email: "new1@example.com" });
      expect(response.json().token.length).toBeGreaterThanOrEqual(32);
    });

    it("trims and lower-cases the email", async () => {
      const response = await signUp("  New1@Example.COM ", "longenough");

      expect(response.statusCode).toBe(201);
      expect(response.json().email).toBe("new1@example.com");
    });

    it("refuses an email that is already used, whatever its case, and creates nothing", async () => {
      await signUp("tester@example.com", "testpass123");

      const response = await signUp("Tester@Example.com", "otherpass123");

      expect(response.statusCode).toBe(409);
      expect(response.json()).toEqual({ error: "email_taken" });
      const login = await logIn("tester@example.com", "otherpass123");
      expect(login.statusCode).toBe(401);
    });

    it("refuses a password shorter than 8 characters and creates nothing", async () => {
      const response = await signUp("new1@example.com", "1234567");

      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ error: "password_too_short" });
      const retry = await signUp("new1@example.com", "12345678");
      expect(retry.statusCode).toBe(201);
    });

    it("refuses an email that is not one", async () => {
      const response = await signUp("not-an-email", "longenough");

      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ error: "invalid_email" });
    });

    it("never stores or answers the password in plain text", async () => {
      const response = await signUp("new1@example.com", "plaintext-secret");

      expect(response.body).not.toContain("plaintext-secret");
      const rows = database.prepare("SELECT * FROM users").all();
      expect(JSON.stringify(rows)).not.toContain("plaintext-secret");
    });

    it("gives two users with the same password different hashes", async () => {
      await signUp("a@example.com", "samepassword");
      await signUp("b@example.com", "samepassword");

      const rows = database.prepare("SELECT password_hash FROM users").all() as { password_hash: string }[];
      const [first, second] = rows;
      expect(first?.password_hash).toEqual(expect.any(String));
      expect(first?.password_hash).not.toBe(second?.password_hash);
    });
  });

  describe("POST /auth/login", () => {
    beforeEach(async () => {
      await signUp("tester@example.com", "testpass123");
    });

    it("answers a new session token for the right email and password", async () => {
      const response = await logIn(" TESTER@example.com", "testpass123");

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ token: expect.any(String), email: "tester@example.com" });
    });

    it("refuses a wrong password", async () => {
      const response = await logIn("tester@example.com", "wrongpass123");

      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ error: "wrong_credentials" });
    });

    it("refuses an unknown email the same way", async () => {
      const response = await logIn("nobody@example.com", "testpass123");

      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ error: "wrong_credentials" });
    });
  });

  describe("the session", () => {
    it("lets a signed-up user through to other routes", async () => {
      const { token } = (await signUp("new1@example.com", "longenough")).json();

      const response = await app.inject({ method: "GET", url: "/profile", headers: { authorization: `Bearer ${token}` } });

      expect(response.statusCode).not.toBe(401);
    });

    it.each(["/profile", "/log?date=2026-12-23", "/foods/search?q=oats"])(
      "answers 401 on %s without a token",
      async (url) => {
        const response = await app.inject({ method: "GET", url });

        expect(response.statusCode).toBe(401);
        expect(response.json()).toEqual({ error: "unauthorized" });
      },
    );

    it("answers 401 with an unknown token", async () => {
      const response = await app.inject({ method: "GET", url: "/profile", headers: { authorization: "Bearer made-up" } });

      expect(response.statusCode).toBe(401);
    });

    it("keeps health open without a token", async () => {
      const response = await app.inject({ method: "GET", url: "/health" });

      expect(response.statusCode).toBe(200);
    });
  });

  describe("POST /auth/logout", () => {
    it("ends the session, so its token answers 401 afterwards", async () => {
      const { token } = (await signUp("new1@example.com", "longenough")).json();
      const headers = { authorization: `Bearer ${token}` };

      const response = await app.inject({ method: "POST", url: "/auth/logout", headers });

      expect(response.statusCode).toBe(204);
      const after = await app.inject({ method: "GET", url: "/profile", headers });
      expect(after.statusCode).toBe(401);
    });

    it("ends only that session", async () => {
      await signUp("tester@example.com", "testpass123");
      const first = (await logIn("tester@example.com", "testpass123")).json().token;
      const second = (await logIn("tester@example.com", "testpass123")).json().token;

      await app.inject({ method: "POST", url: "/auth/logout", headers: { authorization: `Bearer ${first}` } });

      const response = await app.inject({ method: "GET", url: "/profile", headers: { authorization: `Bearer ${second}` } });
      expect(response.statusCode).not.toBe(401);
    });

    it("answers 401 without a token", async () => {
      const response = await app.inject({ method: "POST", url: "/auth/logout" });

      expect(response.statusCode).toBe(401);
    });
  });
});
