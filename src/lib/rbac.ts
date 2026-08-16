import type { Role } from "@prisma/client";
import { hasRole, roleRank } from "./utils";

// Admin-only capabilities
export type OrgCapability =
  | "manage_billing"
  | "change_plan"
  | "invite_members"
  | "remove_members"
  | "edit_org_settings"
  | "delete_org"
  | "view_billing"
  | "manage_integrations"
  | "view_audit_log"
  | "assign_roles";

/** Whether the user has a specific org-management capability. */
export function hasCapability(role: Role, capability: OrgCapability): boolean {
  switch (capability) {
    case "manage_billing":
    case "change_plan":
    case "invite_members":
    case "remove_members":
    case "edit_org_settings":
    case "delete_org":
    case "manage_integrations":
    case "view_audit_log":
    case "assign_roles":
      // Only ADMIN and above can manage the org
      return hasRole(role, "ADMIN");
    case "view_billing":
      // ADMIN can view billing; MEMBER cannot
      return hasRole(role, "ADMIN");
    default:
      return false;
  }
}

/** Whether a member role can edit a specific resource type (data-level access). */
export type ResourceType =
  | "assessment"
  | "control"
  | "policy"
  | "vendor"
  | "incident"
  | "dpia"
  | "dsr"
  | "remediation"
  | "evidence"
  | "risk"
  | "action_plan";

export function canEditResource(role: Role, resource: ResourceType): boolean {
  // MEMBER and above can edit operational data
  if (hasRole(role, "MEMBER")) return true;
  return false;
}

/** Convenience: is this user an org admin (or higher)? */
export function isOrgAdmin(role: Role): boolean {
  return hasRole(role, "ADMIN");
}

/** Convenience: is this user a super admin? */
export function isSuperAdmin(role: Role): boolean {
  return role === "SUPER_ADMIN";
}

// ── Member-management helpers ──────────────────────────────────────────

/**
 * Whether the role can manage members (add/remove).
 * ADMIN and above can manage members.
 */
export function canManageMembers(role: Role): boolean {
  return hasRole(role, "ADMIN");
}

/**
 * Whether `adminRole` can invite a user with `targetRole`.
 *
 * Rules:
 * - Only ADMIN and above (rank >= ADMIN) can invite anyone
 * - ADMIN can invite MEMBER, STORE_MANAGER, or ADMIN (but not SUPER_ADMIN)
 * - Only SUPER_ADMIN can invite another SUPER_ADMIN
 */
export function canInviteToRole(adminRole: Role, targetRole: Role): boolean {
  // Only ADMIN and above can invite at all
  if (roleRank[adminRole] < roleRank["ADMIN"]) {
    return false;
  }
  // Only SUPER_ADMIN can invite another SUPER_ADMIN
  if (targetRole === "SUPER_ADMIN") {
    return adminRole === "SUPER_ADMIN";
  }
  return true;
}

/**
 * Whether the user can delete (remove) a target user.
 * - Cannot remove yourself (checked at call site)
 * - ADMIN can remove MEMBER / STORE_MANAGER
 * - Only SUPER_ADMIN can remove ADMIN or SUPER_ADMIN
 * - Non-admin cannot remove anyone
 */
export function canRemoveUser(actorRole: Role, targetRole: Role): boolean {
  if (!canManageMembers(actorRole)) return false;
  if (targetRole === "SUPER_ADMIN") return actorRole === "SUPER_ADMIN";
  if (targetRole === "ADMIN") return actorRole === "SUPER_ADMIN";
  return true;
}

/** Whether the user can change the org's plan/subscription. */
export function canChangePlan(role: Role): boolean {
  return hasRole(role, "ADMIN");
}

/** Whether the user can view the audit log. */
export function canViewAuditLog(role: Role): boolean {
  return hasRole(role, "ADMIN");
}
