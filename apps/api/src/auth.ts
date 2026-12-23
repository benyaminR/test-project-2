import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { FastifyInstance, FastifyReply } from "fastify";
import {
  type ErrorCode,
  type ErrorResponse,
  type SessionResponse,
  loginRequestSchema,
  signupRequestSchema,
} from "@plate/shared";
import type { AppDatabase } from "./database";

declare module "fastify" {
  interface FastifyRequest {
    // The logged-in user, set by the auth hook on every route that needs a session.
    userId: number;
  }
}

const scryptAsync = promisify(scrypt) as (password: string, salt: string, keyLength: number) => Promise<Buffer>;
const hashLength = 64;

// The routes anyone may call without a session.
const publicRoutes = new Set(["/health", "/auth/signup", "/auth/login"]);

async function hashPassword(password: string, salt: string): Promise<Buffer> {
  return scryptAsync(password, salt, hashLength);
}

// Sessions are stored by the SHA-256 of their token, so the database never holds a usable token.
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function refuse(reply: FastifyReply, statusCode: number, error: ErrorCode) {
  const body: ErrorResponse = { error };
  return reply.code(statusCode).send(body);
}

function readBearerToken(authorization: string | undefined): string | undefined {
  const match = authorization?.match(/^Bearer (\S+)$/);
  return match?.[1];
}

export function registerAuth(app: FastifyInstance, database: AppDatabase): void {
  const insertUser = database.prepare<[string, string, string], unknown>(
    "INSERT INTO users (email, password_hash, password_salt) VALUES (?, ?, ?)",
  );
  const findUserByEmail = database.prepare<[string], { id: number; password_hash: string; password_salt: string }>(
    "SELECT id, password_hash, password_salt FROM users WHERE email = ?",
  );
  const insertSession = database.prepare<[string, number], unknown>(
    "INSERT INTO sessions (token_hash, user_id) VALUES (?, ?)",
  );
  const findSession = database.prepare<[string], { user_id: number }>(
    "SELECT user_id FROM sessions WHERE token_hash = ?",
  );
  const deleteSession = database.prepare<[string], unknown>("DELETE FROM sessions WHERE token_hash = ?");

  function startSession(userId: number, email: string): SessionResponse {
    const token = randomBytes(32).toString("base64url");
    insertSession.run(hashToken(token), userId);
    return { token, email };
  }

  app.decorateRequest("userId", 0);

  app.addHook("onRequest", async (request, reply) => {
    if (publicRoutes.has(request.routeOptions.url ?? "")) return;
    const token = readBearerToken(request.headers.authorization);
    const session = token === undefined ? undefined : findSession.get(hashToken(token));
    if (session === undefined) return refuse(reply, 401, "unauthorized");
    request.userId = session.user_id;
  });

  app.post("/auth/signup", async (request, reply) => {
    const parsed = signupRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      const isEmailWrong = parsed.error.issues.some((issue) => issue.path[0] === "email");
      return refuse(reply, 400, isEmailWrong ? "invalid_email" : "password_too_short");
    }
    const { email, password } = parsed.data;
    if (findUserByEmail.get(email) !== undefined) return refuse(reply, 409, "email_taken");

    const salt = randomBytes(16).toString("hex");
    const passwordHash = (await hashPassword(password, salt)).toString("hex");
    const created = database.transaction(() => {
      if (findUserByEmail.get(email) !== undefined) return undefined;
      const userId = Number(insertUser.run(email, passwordHash, salt).lastInsertRowid);
      return startSession(userId, email);
    })();
    if (created === undefined) return refuse(reply, 409, "email_taken");
    return reply.code(201).send(created);
  });

  app.post("/auth/login", async (request, reply) => {
    const parsed = loginRequestSchema.safeParse(request.body);
    if (!parsed.success) return refuse(reply, 401, "wrong_credentials");
    const { email, password } = parsed.data;
    const user = findUserByEmail.get(email);
    if (user === undefined) return refuse(reply, 401, "wrong_credentials");

    const given = await hashPassword(password, user.password_salt);
    if (!timingSafeEqual(given, Buffer.from(user.password_hash, "hex"))) {
      return refuse(reply, 401, "wrong_credentials");
    }
    return startSession(user.id, email);
  });

  app.post("/auth/logout", async (request, reply) => {
    const token = readBearerToken(request.headers.authorization);
    if (token !== undefined) deleteSession.run(hashToken(token));
    return reply.code(204).send();
  });
}
