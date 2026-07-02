import { describe, it, expect } from "vitest";
import { canAccessClient, isConsultant } from "./consultant-rbac";

describe("consultant RBAC + tenant isolation", () => {
  it("identifies consultants and super admins", () => {
    expect(isConsultant("CONSULTANT")).toBe(true);
    expect(isConsultant("SUPER_ADMIN")).toBe(true);
    expect(isConsultant("ADMIN")).toBe(false);
    expect(isConsultant("MEMBER")).toBe(false);
  });

  it("lets a consultant access only their engaged clients", () => {
    expect(canAccessClient("CONSULTANT", ["org-a", "org-b"], "org-a")).toBe(
      true,
    );
    expect(canAccessClient("CONSULTANT", ["org-a", "org-b"], "org-c")).toBe(
      false,
    );
  });

  it("blocks consultants with no engagements (no cross-client leakage)", () => {
    expect(canAccessClient("CONSULTANT", [], "org-a")).toBe(false);
  });

  it("blocks non-consultant roles entirely", () => {
    expect(canAccessClient("ADMIN", ["org-a"], "org-a")).toBe(false);
    expect(canAccessClient("MEMBER", ["org-a"], "org-a")).toBe(false);
  });

  it("super admin bypasses engagement checks", () => {
    expect(canAccessClient("SUPER_ADMIN", [], "any-org")).toBe(true);
  });
});
