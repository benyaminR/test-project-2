import { z } from "zod";

export const minimumPasswordLength = 8;

// Emails are trimmed and lower-cased, so "  Me@Example.com " and "me@example.com" are one account.
const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

// The body of `POST /auth/signup`.
export const signupRequestSchema = z.object({
  email: emailSchema,
  password: z.string().min(minimumPasswordLength),
});

export type SignupRequest = z.input<typeof signupRequestSchema>;

// The body of `POST /auth/login`.
export const loginRequestSchema = z.object({
  email: emailSchema,
  password: z.string(),
});

export type LoginRequest = z.input<typeof loginRequestSchema>;

// What signing up or logging in answers: the session token to send as `Authorization: Bearer <token>`.
export const sessionResponseSchema = z.object({
  token: z.string().min(1),
  email: z.string(),
});

export type SessionResponse = z.infer<typeof sessionResponseSchema>;

export const errorCodeSchema = z.enum([
  "invalid_email",
  "password_too_short",
  "email_taken",
  "wrong_credentials",
  "unauthorized",
  "missing_query",
  "food_not_found",
  "food_search_unavailable",
]);

export type ErrorCode = z.infer<typeof errorCodeSchema>;

// What the backend answers when it refuses a request.
export const errorResponseSchema = z.object({
  error: errorCodeSchema,
});

export type ErrorResponse = z.infer<typeof errorResponseSchema>;
