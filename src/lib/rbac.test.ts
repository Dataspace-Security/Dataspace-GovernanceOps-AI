import { describe, it, expect } from "vitest";
import { hasRole } from "./utils";
import {
  hasCapability,
  canEditResource,
  isOrgAdmin,
  isSuperAdmin,
} from "./rbac";
import type { OrgCapability, ResourceType } from "./rbac";
import type { Role } from "@prisma/client";

const ALL_ROLES: Role[] = [
  "VISITOR",
  "EXTERNAL_AUDITOR",
  "STORE_MANAGER",
  "MEMBER",
  "CONSULTANT",
  "ADMIN",
  "SUPER_ADMIN",
];

describe("hasCapability", () => {
  const adminCapabilities: OrgCapability[] = [
    "manage_billing",
    "change_plan",
    "invite_members",
    "remove_members",
    "edit_org_settings",
    "delete_org",
    "view_billing",
    "manage_integrations",
    "view_audit_log",
    "assign_roles",
  ];

  for (const role of ALL_ROLES) {
    for (const cap of adminCapabilities) {
      it(`should_${role}_${cap}_is_${isOrgAdmin(role) ? "allowed" : "denied"}`, () => {
        expect(hasCapability(role, cap)).toBe(isOrgAdmin(role));
      });
    }
  }
});

describe("canEditResource", () => {
  const resources: ResourceType[] = [
    "assessment",
    "control",
    "policy",
    "vendor",
    "incident",
    "dpia",
    "dsr",
    "remediation",
    "evidence",
    "risk",
    "action_plan",
  ];

  for (const role of ALL_ROLES) {
    for (const resource of resources) {
      it(`should_allow_${role}_to_edit_${resource}`, () => {
        const expected = hasRole(role, "MEMBER");
        expect(canEditResource(role, resource)).toBe(expected);
      });
    }
  }
});

describe("isOrgAdmin", () => {
  it("should_return_true_for_ADMIN", () => {
    expect(isOrgAdmin("ADMIN")).toBe(true);
  });
  it("should_return_true_for_SUPER_ADMIN", () => {
    expect(isOrgAdmin("SUPER_ADMIN")).toBe(true);
  });
  it("should_return_false_for_MEMBER", () => {
    expect(isOrgAdmin("MEMBER")).toBe(false);
  });
});

describe("isSuperAdmin", () => {
  it("should_return_true_only_for_SUPER_ADMIN", () => {
    expect(isSuperAdmin("SUPER_ADMIN")).toBe(true);
    for (const role of ALL_ROLES.filter((r) => r !== "SUPER_ADMIN")) {
      expect(isSuperAdmin(role)).toBe(false);
    }
  });
});
