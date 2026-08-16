import { describe, it, expect } from "vitest";
import type { Role } from "@prisma/client";
import {
  canManageMembers,
  canChangePlan,
  canViewAuditLog,
  canInviteToRole,
  canRemoveUser,
} from "./rbac";

describe("canManageMembers", () => {
  it("should_return_true_for_ADMIN", () => {
    expect(canManageMembers("ADMIN")).toBe(true);
  });

  it("should_return_true_for_SUPER_ADMIN", () => {
    expect(canManageMembers("SUPER_ADMIN")).toBe(true);
  });

  it("should_return_false_for_MEMBER", () => {
    expect(canManageMembers("MEMBER")).toBe(false);
  });

  it("should_return_false_for_VISITOR", () => {
    expect(canManageMembers("VISITOR")).toBe(false);
  });
});

describe("canChangePlan", () => {
  it("should_return_true_for_ADMIN", () => {
    expect(canChangePlan("ADMIN")).toBe(true);
  });

  it("should_return_false_for_MEMBER", () => {
    expect(canChangePlan("MEMBER")).toBe(false);
  });
});

describe("canViewAuditLog", () => {
  it("should_return_true_for_ADMIN", () => {
    expect(canViewAuditLog("ADMIN")).toBe(true);
  });

  it("should_return_false_for_MEMBER", () => {
    expect(canViewAuditLog("MEMBER")).toBe(false);
  });
});

describe("canInviteToRole", () => {
  // ADMIN can invite MEMBER or ADMIN, but NOT SUPER_ADMIN
  it("should_allow_ADMIN_to_invite_MEMBER", () => {
    expect(canInviteToRole("ADMIN", "MEMBER")).toBe(true);
  });

  it("should_allow_ADMIN_to_invite_ADMIN", () => {
    expect(canInviteToRole("ADMIN", "ADMIN")).toBe(true);
  });

  it("should_not_allow_ADMIN_to_invite_SUPER_ADMIN", () => {
    expect(canInviteToRole("ADMIN", "SUPER_ADMIN")).toBe(false);
  });

  // SUPER_ADMIN can invite any role, including another SUPER_ADMIN
  it("should_allow_SUPER_ADMIN_to_invite_SUPER_ADMIN", () => {
    expect(canInviteToRole("SUPER_ADMIN", "SUPER_ADMIN")).toBe(true);
  });

  it("should_allow_SUPER_ADMIN_to_invite_ADMIN", () => {
    expect(canInviteToRole("SUPER_ADMIN", "ADMIN")).toBe(true);
  });

  it("should_allow_SUPER_ADMIN_to_invite_MEMBER", () => {
    expect(canInviteToRole("SUPER_ADMIN", "MEMBER")).toBe(true);
  });

  // Lower roles cannot invite
  it("should_not_allow_MEMBER_to_invite_anyone", () => {
    const targets: Role[] = ["MEMBER", "ADMIN", "SUPER_ADMIN"];
    for (const target of targets) {
      expect(canInviteToRole("MEMBER", target)).toBe(false);
    }
  });

  it("should_not_allow_VISITOR_to_invite_anyone", () => {
    expect(canInviteToRole("VISITOR", "MEMBER")).toBe(false);
  });
});

describe("canRemoveUser", () => {
  // Self-removal is checked at the call site, not in the helper
  // ADMIN can remove MEMBER / STORE_MANAGER
  it("should_allow_ADMIN_to_remove_MEMBER", () => {
    expect(canRemoveUser("ADMIN", "MEMBER")).toBe(true);
  });

  it("should_allow_ADMIN_to_remove_STORE_MANAGER", () => {
    expect(canRemoveUser("ADMIN", "STORE_MANAGER")).toBe(true);
  });

  // ADMIN cannot remove ADMIN or SUPER_ADMIN
  it("should_not_allow_ADMIN_to_remove_ADMIN", () => {
    expect(canRemoveUser("ADMIN", "ADMIN")).toBe(false);
  });

  it("should_not_allow_ADMIN_to_remove_SUPER_ADMIN", () => {
    expect(canRemoveUser("ADMIN", "SUPER_ADMIN")).toBe(false);
  });

  // SUPER_ADMIN can remove anyone (except self, checked at call site)
  it("should_allow_SUPER_ADMIN_to_remove_MEMBER", () => {
    expect(canRemoveUser("SUPER_ADMIN", "MEMBER")).toBe(true);
  });

  it("should_allow_SUPER_ADMIN_to_remove_ADMIN", () => {
    expect(canRemoveUser("SUPER_ADMIN", "ADMIN")).toBe(true);
  });

  it("should_allow_SUPER_ADMIN_to_remove_SUPER_ADMIN", () => {
    expect(canRemoveUser("SUPER_ADMIN", "SUPER_ADMIN")).toBe(true);
  });

  // MEMBER cannot remove anyone
  it("should_not_allow_MEMBER_to_remove_MEMBER", () => {
    expect(canRemoveUser("MEMBER", "MEMBER")).toBe(false);
  });

  it("should_not_allow_MEMBER_to_remove_ADMIN", () => {
    expect(canRemoveUser("MEMBER", "ADMIN")).toBe(false);
  });

  it("should_not_allow_MEMBER_to_remove_SUPER_ADMIN", () => {
    expect(canRemoveUser("MEMBER", "SUPER_ADMIN")).toBe(false);
  });
});
