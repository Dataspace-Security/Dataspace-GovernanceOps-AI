import type { Role } from "@prisma/client";
import { roleRank } from "@/lib/utils";

/**
 * Option B group-oversight RBAC — PURE (no DB/auth imports) so the isolation
 * rules are unit-testable in isolation (kept separate from scope.ts which pulls
 * in better-auth, exactly like store/scope-rules.ts). The server resolver in
 * scope.ts composes these with the live engagement set + plan cap.
 */

/**
 * Whether a signed-in user may open the Group cockpit: an ADMIN (or above) of a
 * brand org whose plan grants at least one managed entity. Note this is a
 * *capability* gate only — which child orgs they may read is decided per-row by
 * `assertManaged` against their own engagement set, never by role alone.
 */
export function groupAccessAllowed(role: Role, cap: number): boolean {
  return roleRank[role] >= roleRank.ADMIN && cap > 0;
}

/**
 * The headline isolation guard: a brand may only ever read a child org that sits
 * in its own managed (engagement) set. Pure membership check — callers pass the
 * managed set resolved server-side from the signed-in user's engagements.
 */
export function assertManaged(managedOrgIds: string[], orgId: string): boolean {
  return managedOrgIds.includes(orgId);
}

/** Pure cap math for provisioning — true when another entity may be added. */
export function canAddEntity(cap: number, current: number): boolean {
  return cap > 0 && current < cap;
}
