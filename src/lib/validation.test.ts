import { describe, it, expect } from "vitest";
import { loginSchema, signupSchema } from "./validation";

describe("loginSchema", () => {
  it("accepts a valid login", () => {
    expect(
      loginSchema.safeParse({ email: "a@b.com", password: "x" }).success,
    ).toBe(true);
  });
  it("rejects a malformed email", () => {
    expect(
      loginSchema.safeParse({ email: "nope", password: "x" }).success,
    ).toBe(false);
  });
});

describe("signupSchema (organisation-only)", () => {
  const valid = {
    name: "Ravi",
    orgName: "Acme",
    email: "ravi@acme.com",
    password: "longenough",
    consent: true,
  };

  it("accepts a valid signup", () => {
    expect(signupSchema.safeParse(valid).success).toBe(true);
  });

  it("requires an org name", () => {
    expect(
      signupSchema.safeParse({ ...valid, orgName: undefined }).success,
    ).toBe(false);
  });

  it("requires consent", () => {
    expect(signupSchema.safeParse({ ...valid, consent: false }).success).toBe(
      false,
    );
  });

  it("enforces a minimum password length", () => {
    expect(
      signupSchema.safeParse({ ...valid, password: "short" }).success,
    ).toBe(false);
  });

  it("no longer accepts individual signups (Academy leftover removed)", () => {
    const r = signupSchema.safeParse({
      kind: "individual",
      name: "Asha",
      email: "asha@example.com",
      password: "longenough",
      consent: true,
    });
    expect(r.success).toBe(false);
  });
});
