import { describe, it, expect } from "vitest";
import { canEditAssessment } from "./consultant-rbac";

describe("canEditAssessment", () => {
  const ORG = "org-a";

  it("allows an org member of the assessment's org", () => {
    expect(canEditAssessment("MEMBER", ORG, [], ORG)).toBe(true);
    expect(canEditAssessment("ADMIN", ORG, [], ORG)).toBe(true);
  });

  it("denies a member of a different org", () => {
    expect(canEditAssessment("ADMIN", "org-b", [], ORG)).toBe(false);
  });

  it("allows an engaged consultant", () => {
    expect(canEditAssessment("CONSULTANT", null, [ORG], ORG)).toBe(true);
  });

  it("denies an unengaged consultant (no cross-client leakage)", () => {
    expect(canEditAssessment("CONSULTANT", null, [], ORG)).toBe(false);
    expect(canEditAssessment("CONSULTANT", null, ["org-b"], ORG)).toBe(false);
  });

  it("always allows a Super Admin", () => {
    expect(canEditAssessment("SUPER_ADMIN", null, [], ORG)).toBe(true);
  });

  it("denies a visitor", () => {
    expect(canEditAssessment("VISITOR", null, [], ORG)).toBe(false);
  });
});
