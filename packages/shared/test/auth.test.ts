import { describe, expect, it } from "vitest";
import { changePasswordRequestSchema, loginRequestSchema, signupRequestSchema } from "../src";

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

describe("changePasswordRequestSchema", () => {
  it("refuses a new password of fewer than 8 characters", () => {
    expect(changePasswordRequestSchema.safeParse({ currentPassword: "testpass123", newPassword: "1234567" }).success).toBe(
      false,
    );
  });

  it("takes any current password, so a wrong one is told apart from a short new one", () => {
    expect(changePasswordRequestSchema.safeParse({ currentPassword: "x", newPassword: "12345678" }).success).toBe(true);
  });
});
