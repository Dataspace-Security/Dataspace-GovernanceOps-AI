import { describe, it, expect } from "vitest";
import { groupAccessAllowed, assertManaged, canAddEntity } from "./scope-rules";

// Pure isolation rules only — kept off scope.ts/entitlement.ts so vitest never
// pulls in better-auth or prisma (mirrors store/scope.test.ts).

describe("groupAccessAllowed (capability gate)", () => {
  it("allows ADMIN and above when the cap is positive", () => {
    expect(groupAccessAllowed("ADMIN", 250)).toBe(true);
    expect(groupAccessAllowed("SUPER_ADMIN", 1)).toBe(true);
  });

  it("denies sub-admin roles even with a cap", () => {
    for (const role of [
      "VISITOR",
      "STORE_MANAGER",
      "MEMBER",
      "CONSULTANT",
    ] as const) {
      expect(groupAccessAllowed(role, 250)).toBe(false);
    }
  });

  it("denies an admin when the plan grants no entities", () => {
    expect(groupAccessAllowed("ADMIN", 0)).toBe(false);
    expect(groupAccessAllowed("SUPER_ADMIN", 0)).toBe(false);
  });
});

describe("assertManaged (headline isolation guard)", () => {
  const managed = ["org-x", "org-y"];

  it("allows a child org in the brand's own managed set", () => {
    expect(assertManaged(managed, "org-x")).toBe(true);
    expect(assertManaged(managed, "org-y")).toBe(true);
  });

  it("blocks an org the brand does not manage (cross-tenant)", () => {
    expect(assertManaged(managed, "org-z")).toBe(false);
  });

  it("blocks everything for a brand with no managed entities", () => {
    expect(assertManaged([], "org-x")).toBe(false);
  });
});

describe("canAddEntity (cap math)", () => {
  it("allows adding while under the cap", () => {
    expect(canAddEntity(3, 0)).toBe(true);
    expect(canAddEntity(3, 2)).toBe(true);
  });

  it("blocks at or over the cap", () => {
    expect(canAddEntity(3, 3)).toBe(false);
    expect(canAddEntity(3, 4)).toBe(false);
  });

  it("blocks when the feature is off (cap 0)", () => {
    expect(canAddEntity(0, 0)).toBe(false);
  });
});
