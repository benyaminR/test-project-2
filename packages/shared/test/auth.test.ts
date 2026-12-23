import { describe, expect, it } from "vitest";
import { loginRequestSchema, signupRequestSchema } from "../src";

describe("signupRequestSchema", () => {
  it("trims and lower-cases the email", () => {
    expect(signupRequestSchema.parse({ email: "  Me@Example.COM ", password: "12345678" })).toEqual({
      email: "me@example.com",
      password: "12345678",
    });
  });

  it("refuses a password of fewer than 8 characters", () => {
    expect(signupRequestSchema.safeParse({ email: "me@example.com", password: "1234567" }).success).toBe(false);
  });

  it("refuses an email that is not one", () => {
    expect(signupRequestSchema.safeParse({ email: "me", password: "12345678" }).success).toBe(false);
  });
});

describe("loginRequestSchema", () => {
  it("lower-cases the email and keeps the password as typed", () => {
    expect(loginRequestSchema.parse({ email: "ME@example.com", password: " Pass " })).toEqual({
      email: "me@example.com",
      password: " Pass ",
    });
  });
});
