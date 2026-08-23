import { prisma } from "@/lib/prisma";
import type { PlanKey } from "@prisma/client";
import { grantIsActive } from "@/lib/billing-status";
import { normalizeCustomerPhone } from "@/lib/payments/customer-phone";

/**
 * Plan & feature gating. The org's plan comes from its Subscription (active or
 * trialing); otherwise it falls back to the Free plan. `Plan.features` is the
 * JSON flag bag seeded in Sprint 1.
 */

export type PlanFeatures = {
  assessments?: number | "unlimited";
  frameworks?: string[];
  frameworkAddOns?: boolean;
  ai?: boolean;
  governance?: boolean;
  approvals?: boolean;
  dpoCopilot?: boolean;
  monitoring?: boolean;
  sso?: boolean;
  branding?: boolean;
  whiteLabel?: boolean;
  multiClient?: boolean;
  managedEntities?: number;
  reports?: string[];
};

export type ResolvedPlan = {
  key: PlanKey;
  name: string;
  features: PlanFeatures;
  status: string; // active | trialing | free | past_due
  billingCycle: string | null;
  seatLimit: number;
  seats: number;
  currentPeriodEnd: Date | null;
  trialEndsAt: Date | null;
};

/** Boolean features that gate a paid module, and the lowest plan that unlocks them. */
export const FEATURE_MIN_PLAN: Record<string, PlanKey> = {
  ai: "professional",
  governance: "professional",
  frameworkAddOns: "professional",
  approvals: "enterprise",
  dpoCopilot: "enterprise",
  monitoring: "enterprise",
  sso: "enterprise",
  branding: "enterprise",
};

/** Resolve the org's effective plan (falls back to Free). */
export async function getOrgPlan(orgId: string): Promise<ResolvedPlan> {
  const sub = await prisma.subscription.findUnique({
    where: { orgId },
    include: { plan: true },
  });

  if (sub && grantIsActive(sub, new Date())) {
    return {
      key: sub.plan.key,
      name: sub.plan.name,
      features: (sub.plan.features as PlanFeatures) ?? {},
      status: sub.status,
      billingCycle: sub.billingCycle,
      seatLimit: sub.plan.seatLimit,
      seats: sub.seatsUsed,
      currentPeriodEnd: sub.currentPeriodEnd,
      trialEndsAt: sub.trialEndsAt,
    };
  }

  const free = await prisma.plan.findUnique({ where: { key: "free" } });
  return {
    key: "free",
    name: free?.name ?? "Free",
    features: (free?.features as PlanFeatures) ?? {
      assessments: 1,
    },
    status: "free",
    billingCycle: null,
    seatLimit: free?.seatLimit ?? 2,
    seats: sub?.seatsUsed ?? 0,
    currentPeriodEnd: null,
    trialEndsAt: null,
  };
}

/** Whether the org's plan unlocks a boolean feature. */
export async function hasPlanFeature(
  orgId: string,
  feature: keyof PlanFeatures,
): Promise<boolean> {
  const plan = await getOrgPlan(orgId);
  return plan.features[feature] === true;
}

/** Assessment quota check for the org's plan. */
export async function canCreateAssessment(orgId: string): Promise<{
  ok: boolean;
  limit: number | "unlimited";
  used: number;
  upgradeTo?: PlanKey;
}> {
  const plan = await getOrgPlan(orgId);
  const limit = plan.features.assessments ?? 1;
  if (limit === "unlimited") return { ok: true, limit, used: 0 };
  const used = await prisma.assessment.count({ where: { orgId } });
  return {
    ok: used < limit,
    limit,
    used,
    upgradeTo: used < limit ? undefined : "starter",
  };
}

/** The lowest plan that unlocks a feature (for upsell CTAs). */
export function upgradePlanFor(feature: string): PlanKey {
  return FEATURE_MIN_PLAN[feature] ?? "professional";
}

/**
 * Activate (or change) an org's subscription immediately. Used by the dev /
 * no-Razorpay path and by the webhook on `subscription.activated`. Idempotent.
 */
export async function activateSubscription(
  orgId: string,
  planKey: PlanKey,
  billingCycle: "monthly" | "annual",
  razorpaySubscriptionId?: string,
  opts?: { compExpiresAt?: Date | null; trialEndsAt?: Date | null },
) {
  const end = new Date();
  if (billingCycle === "annual") end.setFullYear(end.getFullYear() + 1);
  else end.setMonth(end.getMonth() + 1);

  // Only touch compExpiresAt when the caller explicitly passes it (manual
  // Super-Admin grants). Razorpay/webhook callers omit opts, leaving it null.
  const comp =
    opts && "compExpiresAt" in opts
      ? { compExpiresAt: opts.compExpiresAt }
      : {};

  // Only touch trialEndsAt when the caller explicitly passes it (signup flow).
  // Razorpay/webhook callers omit opts, so the field remains null.
  const trialEndsAt =
    opts && "trialEndsAt" in opts
      ? { trialEndsAt: opts.trialEndsAt }
      : {};

  return prisma.subscription.upsert({
    where: { orgId },
    update: {
      planKey,
      billingCycle,
      status: "active",
      currentPeriodEnd: end,
      ...comp,
      ...trialEndsAt,
      ...(razorpaySubscriptionId ? { razorpaySubscriptionId } : {}),
    },
    create: {
      orgId,
      planKey,
      billingCycle,
      status: "active",
      currentPeriodEnd: end,
      ...comp,
      ...trialEndsAt,
      razorpaySubscriptionId,
    },
  });
}

/**
 * Resolve a billing phone for payment checkout.
 * Priority: explicit override → governance contacts (DPO, grievance) → sandbox env fallback.
 */
export async function resolveOrgBillingPhone(
  orgId: string,
  override?: string | null,
): Promise<string | null> {
  const fromOverride = normalizeCustomerPhone(override);
  if (fromOverride) return fromOverride;

  const contacts = await prisma.governanceContact.findMany({
    where: { orgId, phone: { not: null } },
    select: { phone: true, role: true },
  });

  for (const role of ["dpo", "grievance"] as const) {
    const contact = contacts.find((c) => c.role === role);
    const normalized = normalizeCustomerPhone(contact?.phone);
    if (normalized) return normalized;
  }

  for (const contact of contacts) {
    const normalized = normalizeCustomerPhone(contact.phone);
    if (normalized) return normalized;
  }

  return normalizeCustomerPhone(process.env.CASHFREE_DEFAULT_CUSTOMER_PHONE);
}
