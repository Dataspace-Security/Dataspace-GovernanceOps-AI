import { describe, it, expect } from "vitest";
import { validatePassword } from "./password-policy";

describe("validatePassword (AUTHZ-09)", () => {
  it("accepts a strong password", () => {
    const r = validatePassword("MyP@ssw0rd!");
    expect(r.ok).toBe(true);
    expect(r.violations).toEqual([]);
  });

  it("rejects passwords shorter than 8 characters", () => {
    const r = validatePassword("Abc1!");
    expect(r.ok).toBe(false);
    expect(r.violations).toContain("At least 8 characters required");
  });

  it("rejects passwords without uppercase", () => {
    const r = validatePassword("mypassword1!");
    expect(r.ok).toBe(false);
    expect(r.violations).toContain("At least one uppercase letter required");
  });

  it("rejects passwords without lowercase", () => {
    const r = validatePassword("MYPASSWORD1!");
    expect(r.ok).toBe(false);
    expect(r.violations).toContain("At least one lowercase letter required");
  });

  it("rejects passwords without a digit", () => {
    const r = validatePassword("MyPassword!");
    expect(r.ok).toBe(false);
    expect(r.violations).toContain("At least one digit required");
  });

  it("rejects passwords without a special character", () => {
    const r = validatePassword("MyPassword1");
    expect(r.ok).toBe(false);
    expect(r.violations).toContain("At least one special character required");
  });

  it("reports all violations at once", () => {
    const r = validatePassword("weak");
    expect(r.ok).toBe(false);
    expect(r.violations.length).toBeGreaterThanOrEqual(4);
  });
});
