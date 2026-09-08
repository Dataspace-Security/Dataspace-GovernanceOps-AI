import { describe, it, expect } from "vitest";
import { loginSchema, signupSchema, validateOrgName } from "./validation";

describe("loginSchema", () => {
  it("accepts a valid login", () => {
    expect(
      loginSchema.safeParse({ email: "a@b.com", password: "password1" })
        .success,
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
    phone: "+919876543210",
    email: "ravi@acme.com",
    password: "longenough",
    consent: true,
    termsAccepted: true,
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

  it("requires terms acceptance", () => {
    expect(
      signupSchema.safeParse({ ...valid, termsAccepted: false }).success,
    ).toBe(false);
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
      termsAccepted: true,
    });
    expect(r.success).toBe(false);
  });
});

describe("validateOrgName", () => {
  it("accepts a normal org name", () => {
    expect(validateOrgName("Acme Retail Pvt Ltd")).toBeNull();
  });

  it("rejects reserved names (case-insensitive)", () => {
    expect(validateOrgName("Admin")).not.toBeNull();
    expect(validateOrgName("api")).not.toBeNull();
  });

  it("rejects reserved brand names", () => {
    expect(validateOrgName("dataspace")).not.toBeNull();
  });

  it("rejects names containing inappropriate language", () => {
    // Constructed so the test itself carries no slur — uses a mild token.
    expect(validateOrgName("damn corp")).not.toBeNull();
  });

  it("cannot be bypassed with punctuation around a blocked word", () => {
    expect(validateOrgName("damn. corp")).not.toBeNull();
    expect(validateOrgName("damn!corp")).not.toBeNull();
  });

  it("does not false-positive on words containing a blocked substring", () => {
    // "Assurance" contains "ass" but is a legitimate business word.
    expect(validateOrgName("Assurance Partners")).toBeNull();
  });
});
