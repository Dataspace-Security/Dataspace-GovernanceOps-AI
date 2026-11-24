import { prisma } from "@/lib/prisma";
import type { PlanKey } from "@prisma/client";
import { grantIsActive } from "@/lib/billing-status";
import { trialFinalizationOutcome } from "@/lib/billing-trial-finalize";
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
  /** Paid plan bought during trial — activates when trial ends. */
  pendingPlanKey: PlanKey | null;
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
      pendingPlanKey: sub.pendingPlanKey,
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
    // Keep trialEndsAt so the UI can show "trial ended" and block re-trial.
    trialEndsAt: sub?.trialEndsAt ?? null,
    pendingPlanKey: sub?.pendingPlanKey ?? null,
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

export {
  PLAN_TIER_ORDER,
  planTierRank,
  classifyPlanChange,
  classifyPlanSelection,
  normalizeBillingCycle,
  planChangeBlockedReason,
  type PlanChangeKind,
  type PlanSelectionKind,
  type BillingCycle,
} from "@/lib/billing-plan-change";

/**
 * Activate (or change) an org's subscription.
 *
 * If the org is still inside an active free trial, the paid plan is scheduled
 * via `pendingPlanKey` and only starts when the trial ends (cron / expire path).
 * Pass `startImmediately: true` to convert early (admin overrides).
 */
export async function activateSubscription(
  orgId: string,
  planKey: PlanKey,
  billingCycle: "monthly" | "annual",
  provider: string = "cashfree",
  opts?: {
    compExpiresAt?: Date | null;
    trialEndsAt?: Date | null;
    startImmediately?: boolean;
  },
) {
  const now = new Date();
  const existing = await prisma.subscription.findUnique({ where: { orgId } });

  const isTrialing =
    !!existing &&
    existing.status === "trialing" &&
    !!existing.trialEndsAt &&
    existing.trialEndsAt.getTime() > now.getTime();

  // Purchase during trial → keep trial access; paid plan starts after trialEndsAt.
  if (isTrialing && !opts?.startImmediately) {
    return prisma.subscription.update({
      where: { orgId },
      data: {
        pendingPlanKey: planKey,
        billingCycle,
        provider,
        // Keep planKey / status / trialEndsAt / currentPeriodEnd as-is (trial).
      },
    });
  }

  const end = addBillingPeriod(now, billingCycle);

  const comp =
    opts && "compExpiresAt" in opts
      ? { compExpiresAt: opts.compExpiresAt }
      : {};

  // Explicit override, else mark trial as used so it cannot restart.
  let trialPatch: { trialEndsAt?: Date | null } = {};
  if (opts && "trialEndsAt" in opts) {
    trialPatch = { trialEndsAt: opts.trialEndsAt };
  } else if (
    existing?.status === "trialing" ||
    (existing?.trialEndsAt != null &&
      existing.trialEndsAt.getTime() > now.getTime())
  ) {
    trialPatch = { trialEndsAt: now };
  }

  return prisma.subscription.upsert({
    where: { orgId },
    update: {
      planKey,
      billingCycle,
      status: "active",
      currentPeriodEnd: end,
      pendingPlanKey: null,
      provider,
      ...comp,
      ...trialPatch,
    },
    create: {
      orgId,
      planKey,
      billingCycle,
      status: "active",
      currentPeriodEnd: end,
      provider,
      ...comp,
      ...trialPatch,
    },
  });
}

/** Length of one billing period from `from`. */
export function addBillingPeriod(
  from: Date,
  cycle: "monthly" | "annual",
): Date {
  const end = new Date(from);
  if (cycle === "annual") end.setFullYear(end.getFullYear() + 1);
  else end.setMonth(end.getMonth() + 1);
  return end;
}

/**
 * True when the org already holds `planKey` on an unexpired paid period, so a
 * repeated authorisation callback / webhook must not push the period forward.
 */
export function isAlreadyActiveFor(
  sub: {
    status: string;
    planKey: string;
    pendingPlanKey: string | null;
    currentPeriodEnd: Date | null;
  } | null,
  planKey: string,
  now: Date,
): boolean {
  return (
    !!sub &&
    sub.status === "active" &&
    sub.planKey === planKey &&
    sub.pendingPlanKey == null &&
    !!sub.currentPeriodEnd &&
    sub.currentPeriodEnd.getTime() > now.getTime()
  );
}

/**
 * A successful Autopay renewal debit: extend the period by one cycle from the
 * later of now / the current period end, and clear any past-due flag.
 */
export async function renewSubscriptionPeriod(
  orgId: string,
  cycle: "monthly" | "annual",
) {
  const sub = await prisma.subscription.findUnique({ where: { orgId } });
  if (!sub) return null;
  const now = new Date();
  const base =
    sub.currentPeriodEnd && sub.currentPeriodEnd.getTime() > now.getTime()
      ? sub.currentPeriodEnd
      : now;
  return prisma.subscription.update({
    where: { orgId },
    data: {
      status: "active",
      currentPeriodEnd: addBillingPeriod(base, cycle),
    },
  });
}

/**
 * When a trial ends: activate the pending plan only when a real Autopay
 * mandate for that plan exists (a paid plan purchased during the trial).
 * A `pendingPlanKey` that has no matching mandate — for example a downgrade
 * scheduled during the trial, or any legacy poisoned row — must NOT activate
 * a paid plan; the org falls to Free. (API-01, docs/review/2026-11-22.)
 */
export async function finalizeExpiredTrial(orgId: string) {
  const sub = await prisma.subscription.findUnique({ where: { orgId } });
  if (!sub) return null;

  const outcome = trialFinalizationOutcome({
    pendingPlanKey: sub.pendingPlanKey,
    cashfreeSubscriptionId: sub.cashfreeSubscriptionId,
  });

  if (outcome.activate) {
    const cycle =
      sub.billingCycle === "annual" || sub.billingCycle === "monthly"
        ? sub.billingCycle
        : "monthly";
    return activateSubscription(
      orgId,
      outcome.planKey,
      cycle,
      sub.provider ?? "cashfree",
      {
        startImmediately: true,
        // Keep past trialEndsAt as "trial used" marker.
        trialEndsAt: sub.trialEndsAt ?? new Date(),
      },
    );
  }

  return prisma.subscription.update({
    where: { orgId },
    data: {
      planKey: "free",
      status: "active",
      pendingPlanKey: null,
      // Keep trialEndsAt as a marker that the trial was used and ended.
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
  const org = await prisma.organization.findUnique({
    where: { id: orgId },
    select: { billingPhone: true },
  });
  return normalizeCustomerPhone(org?.billingPhone);
}
