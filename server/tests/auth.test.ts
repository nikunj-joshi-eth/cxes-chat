import { describe, it, expect } from "vitest";
import { signToken, verifyToken } from "../src/auth.js";

describe("jwt round-trip", () => {
  it("verifies tokens it signed", () => {
    const t = signToken({ sub: "u1", username: "alice" });
    const c = verifyToken(t);
    expect(c.sub).toBe("u1");
    expect(c.username).toBe("alice");
  });

  it("rejects garbage", () => {
    expect(() => verifyToken("nope")).toThrow();
  });
});
