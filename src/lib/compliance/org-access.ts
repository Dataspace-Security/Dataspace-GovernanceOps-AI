import type { Role } from "@prisma/client";
import { homePathForRole } from "@/lib/utils";

/**
 * Pure decision for requireOrg() — how to resolve org access for a signed-in
 * user. Kept prisma/next-free so it is unit-testable.
 *
 *  - redirect: org-less roles (consultants authorise per ClientEngagement;
 *    external auditors live in the read-only /auditor portal) must be sent to
 *    their own home and must NEVER fall through to the org-minting branch —
 *    otherwise a stray "…'s organisation" is silently created the first time
 *    they hit any org-internal route, and their user.orgId is mutated.
 *  - use: a normal role that already has an organisation.
 *  - mint: a normal role with no org yet (provisioned on first use).
 */
export type OrgAccess =
  | { action: "redirect"; path: string }
  | { action: "use"; orgId: string }
  | { action: "mint" };

/** Roles that operate outside any single organisation and must be redirected. */
const ORGLESS_ROLES: ReadonlySet<Role> = new Set<Role>([
  "CONSULTANT",
  "EXTERNAL_AUDITOR",
]);

export function orgAccessDecision(
  role: Role,
  orgId: string | null | undefined,
): OrgAccess {
  if (ORGLESS_ROLES.has(role)) {
    return { action: "redirect", path: homePathForRole(role) };
  }
  if (orgId) return { action: "use", orgId };
  return { action: "mint" };
}
