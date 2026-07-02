import { describe, it, expect } from "vitest";
import { isAuditor, canAuditFramework, canManageFinding } from "./auditor-rbac";

describe("isAuditor", () => {
  it("is true only for EXTERNAL_AUDITOR", () => {
    expect(isAuditor("EXTERNAL_AUDITOR")).toBe(true);
    expect(isAuditor("MEMBER")).toBe(false);
    expect(isAuditor("ADMIN")).toBe(false);
    expect(isAuditor("SUPER_ADMIN")).toBe(false);
  });
});

describe("canAuditFramework", () => {
  const scopes = ["dpdp"];
  it("allows an auditor on their own org + scoped framework", () => {
    expect(
      canAuditFramework("EXTERNAL_AUDITOR", "org1", scopes, "org1", "dpdp"),
    ).toBe(true);
  });
  it("denies a framework the auditor is not scoped to", () => {
    expect(
      canAuditFramework(
        "EXTERNAL_AUDITOR",
        "org1",
        scopes,
        "org1",
        "sebi_cscrf",
      ),
    ).toBe(false);
  });
  it("denies a different org (cross-tenant)", () => {
    expect(
      canAuditFramework("EXTERNAL_AUDITOR", "org1", scopes, "org2", "dpdp"),
    ).toBe(false);
  });
  it("denies when the auditor has no org", () => {
    expect(
      canAuditFramework("EXTERNAL_AUDITOR", null, scopes, "org1", "dpdp"),
    ).toBe(false);
  });
  it("denies non-auditor roles even on their own org", () => {
    expect(canAuditFramework("MEMBER", "org1", scopes, "org1", "dpdp")).toBe(
      false,
    );
    expect(canAuditFramework("ADMIN", "org1", scopes, "org1", "dpdp")).toBe(
      false,
    );
  });
  it("lets SUPER_ADMIN bypass", () => {
    expect(canAuditFramework("SUPER_ADMIN", null, [], "org1", "anything")).toBe(
      true,
    );
  });
});

describe("canManageFinding", () => {
  it("allows the authoring auditor", () => {
    expect(canManageFinding("EXTERNAL_AUDITOR", "u1", "u1")).toBe(true);
  });
  it("denies a different auditor", () => {
    expect(canManageFinding("EXTERNAL_AUDITOR", "u2", "u1")).toBe(false);
  });
  it("denies non-auditor roles (members never write findings)", () => {
    expect(canManageFinding("MEMBER", "u1", "u1")).toBe(false);
    expect(canManageFinding("ADMIN", "u1", "u1")).toBe(false);
  });
  it("lets SUPER_ADMIN bypass", () => {
    expect(canManageFinding("SUPER_ADMIN", "u2", "u1")).toBe(true);
  });
});
