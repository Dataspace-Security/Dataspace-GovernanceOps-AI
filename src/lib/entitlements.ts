import { prisma } from "@/lib/prisma";
import { getOrgPlan } from "@/lib/billing";

/**
 * Per-framework entitlements (Sprint 40). Access to a framework is granted by
 * EITHER the org's plan (e.g. DPDP in the base plan — decision #6) OR an active
 * à-la-carte `FrameworkEntitlement` row (purchase / trial / consultant-assigned).
 * The pure `isEntitlementActive` is the testable core.
 */

export type EntitlementLike = {
  status: string; // active | trialing | expired | cancelled
  expiresAt: Date | null;
};

/** Pure: an entitlement grants access when active/trialing and not past expiry. */
export function isEntitlementActive(
  e: EntitlementLike,
  now: Date = new Date(),
): boolean {
  if (e.status !== "active" && e.status !== "trialing") return false;
  if (e.expiresAt && e.expiresAt.getTime() <= now.getTime()) return false;
  return true;
}

/** Does the org have access to this framework (plan-granted OR entitled)? */
export async function hasFrameworkEntitlement(
  orgId: string,
  frameworkKey: string,
): Promise<boolean> {
  // Plan-granted frameworks (base plan includes DPDP, etc.).
  const plan = await getOrgPlan(orgId);
  if (plan.features.frameworks?.includes(frameworkKey)) return true;

  // À-la-carte entitlement.
  const e = await prisma.frameworkEntitlement.findUnique({
    where: { orgId_frameworkKey: { orgId, frameworkKey } },
    select: { status: true, expiresAt: true },
  });
  return e ? isEntitlementActive(e) : false;
}

/** The set of framework keys the org can access right now (plan ∪ entitlements). */
export async function entitledFrameworks(orgId: string): Promise<string[]> {
  const plan = await getOrgPlan(orgId);
  const fromPlan = plan.features.frameworks ?? [];
  const rows = await prisma.frameworkEntitlement.findMany({
    where: { orgId },
    select: { frameworkKey: true, status: true, expiresAt: true },
  });
  const fromEntitlements = rows
    .filter((r) => isEntitlementActive(r))
    .map((r) => r.frameworkKey);
  return [...new Set([...fromPlan, ...fromEntitlements])];
}

/**
 * Grant (or refresh) an org's entitlement to a framework. Idempotent on
 * (orgId, frameworkKey). Used by checkout fulfilment + consultant assignment.
 *
 * API-09: a trial never replaces a paid entitlement. If the org already holds
 * an active or trialing entitlement for this framework, the call is a no-op
 * (the existing row is preserved).
 */
export async function grantFrameworkEntitlement(
  orgId: string,
  frameworkKey: string,
  source: "purchase" | "plan" | "trial" | "consultant",
  expiresAt: Date | null,
  status: "active" | "trialing" = "active",
): Promise<void> {
  // API-09: never overwrite an active/trialing entitlement with a trial.
  if (status === "trialing") {
    const existing = await prisma.frameworkEntitlement.findUnique({
      where: { orgId_frameworkKey: { orgId, frameworkKey } },
      select: { status: true },
    });
    if (existing && (existing.status === "active" || existing.status === "trialing")) {
      return; // preserve the existing entitlement
    }
  }
  await prisma.frameworkEntitlement.upsert({
    where: { orgId_frameworkKey: { orgId, frameworkKey } },
    update: { source, status, expiresAt },
    create: { orgId, frameworkKey, source, status, expiresAt },
  });
}
