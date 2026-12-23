import { describe, expect, it } from "vitest";
import { healthResponseSchema } from "../src";

describe("healthResponseSchema", () => {
  it("accepts a server that says it is ok", () => {
    expect(healthResponseSchema.parse({ status: "ok" })).toEqual({ status: "ok" });
  });

  it("rejects any other answer", () => {
    expect(healthResponseSchema.safeParse({ status: "down" }).success).toBe(false);
    expect(healthResponseSchema.safeParse("<html>").success).toBe(false);
  });
});
