import type { Role } from "@prisma/client";
import { homePathForRole, isOrgScopedRole, roleRank } from "@/lib/utils";

/**
 * Pure post-login routing across the tenancy hierarchy:
 *
 *   platform (SUPER_ADMIN)
 *   └─ brand / group org (ADMIN with managed-entity entitlement) → /group
 *      └─ organisation (ADMIN, MEMBER)                          → /frameworks
 *         └─ store (STORE_MANAGER + storeLocationId)            → /store
 *   consultants (org-less, per-engagement access)               → /consultant
 *   external auditors (org-less, per-scope read-only portal)    → /auditor
 *
 * No server imports so it is unit-testable; `auth-landing.ts` resolves the
 * inputs from the session + DB.
 */
export type LandingArea =
  "platform" | "group" | "org" | "store" | "consultant" | "auditor";

export type Landing =
  /** Email not proven yet — stay in the auth flow at the OTP step. */
  | { kind: "verify" }
  /**
   * Collect organisation details first: either the account has no
   * organisation yet, or it is an admin whose organisation is still missing
   * its billing mobile number (`orgName` is prefilled in that case).
   */
  | { kind: "onboarding"; orgName?: string | null }
  /** STORE_MANAGER with no store assigned — an admin must assign one. */
  | { kind: "blocked"; reason: "no_store" }
  | { kind: "go"; path: string; area: LandingArea };

export interface LandingInput {
  role: Role;
  orgId: string | null;
  storeLocationId: string | null;
  emailVerified: boolean;
  /** Managed-entity cap of the user's org plan (0 = no group oversight). */
  groupCap: number;
  /** Organisation name / billing phone when the user already belongs to one. */
  orgName?: string | null;
  orgBillingPhone?: string | null;
}

export function decideLanding(input: LandingInput): Landing {
  const {
    role,
    orgId,
    storeLocationId,
    emailVerified,
    groupCap,
    orgName,
    orgBillingPhone,
  } = input;

  if (!emailVerified) return { kind: "verify" };

  if (role === "CONSULTANT")
    return { kind: "go", path: homePathForRole(role), area: "consultant" };
  if (role === "EXTERNAL_AUDITOR")
    return { kind: "go", path: homePathForRole(role), area: "auditor" };

  if (isOrgScopedRole(role) && !orgId) return { kind: "onboarding" };

  // An org admin must complete the organisation profile (billing mobile is
  // required for invoices and payment notifications) before entering.
  if (role === "ADMIN" && !orgBillingPhone) {
    return { kind: "onboarding", orgName: orgName ?? null };
  }

  if (role === "SUPER_ADMIN")
    return { kind: "go", path: homePathForRole(role), area: "platform" };

  if (role === "STORE_MANAGER") {
    return storeLocationId
      ? { kind: "go", path: "/store", area: "store" }
      : { kind: "blocked", reason: "no_store" };
  }

  if (roleRank[role] >= roleRank.ADMIN && groupCap > 0)
    return { kind: "go", path: "/group", area: "group" };

  return { kind: "go", path: homePathForRole(role), area: "org" };
}
