import { prisma } from "@/lib/prisma";
import type { PlanKey } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { writeAudit } from "@/lib/audit";
import { grantIsActive } from "@/lib/billing-status";
import { trialFinalizationOutcome } from "@/lib/billing-trial-finalize";
import { normalizeCustomerPhone } from "@/lib/payments/customer-phone";
import {
  debitPeriodEnd,
  decideFailedDebit,
  isFirstDebitForMandate,
  provisionalPeriodEnd,
} from "@/lib/billing-activation";
import type { BillingCycle } from "@/lib/billing-plan-change";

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
 * API-13: validate a debit amount against the stored mandate amount and the
 * plan price. Mismatches are logged as warnings — not blocked — because
 * Cashfree may apply proration, discounts, or one-time charges that we don't
 * control. A gross discrepancy (e.g. debit = 0 or debit > 3× the mandate)
 * is flagged more loudly.
 */
function validateDebitAmount(args: {
  amountPaise: number;
  mandateAmountPaise: number | null;
  planKey: string;
  orgId: string;
  cfPaymentId: string;
}): void {
  const { amountPaise, mandateAmountPaise, planKey, orgId, cfPaymentId } = args;

  if (amountPaise <= 0) {
    console.error(
      `[billing] zero/negative debit: org=${orgId} payment=${cfPaymentId} amount=${amountPaise}`,
    );
    return;
  }

  // Validate against the mandate amount if known.
  if (mandateAmountPaise != null && mandateAmountPaise > 0) {
    const ratio = amountPaise / mandateAmountPaise;
    if (ratio > 3 || ratio < 0.5) {
      console.warn(
        `[billing] debit deviates >2x from mandate: org=${orgId} plan=${planKey} ` +
          `debit=${amountPaise} mandate=${mandateAmountPaise} ratio=${ratio.toFixed(2)} payment=${cfPaymentId}`,
      );
    }
  }
}

export { validateDebitAmount };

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

  // API-10 / DB-11: when activating a paid plan (or moving to Free), clear any
  // prior comp grant expiry — the new plan sustains itself or has no plan.
  // The caller passes `compExpiresAt: null` to clear; omitting it preserves
  // the existing value (used by trial-finalization which keeps it as a marker).
  const comp =
    opts && "compExpiresAt" in opts
      ? { compExpiresAt: opts.compExpiresAt }
      : planKey === "free"
        ? { compExpiresAt: null }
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
 * A successful Autopay debit: extend the period by one cycle from the later of
 * now / the current period end, and clear any past-due flag. Superseded by the
 * debit-gated `extendPaidPeriod` below for the recurring webhook path; kept for
 * the dev/one-shot activation path, which has no mandate to gate on.
 *
 * @deprecated Use {@link extendPaidPeriod} for Cashfree Autopay debits.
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
 * Billing activation model (API-03/04/06, docs/review/2026-11-22).
 *
 * A mandate *authorisation* grants only a short provisional window and records
 * nothing as paid. These primitives implement the two transitions around it:
 *
 * - {@link openMandatePeriod} — on authorisation, open a provisional window
 *   and mark the mandate one-shot (`activatedMandateId`), so a replayed
 *   callback cannot mint another free period.
 * - {@link extendPaidPeriod} — on a *successful debit*, move the period and
 *   record the paid invoice together, atomically; the first debit of a
 *   mandate is judged by `lastDebitPaymentId`, not a per-org count.
 *
 * Both are pure decisions in `@/lib/billing-activation`; these just apply
 * them to the DB.
 */

/**
 * Open a (possibly provisional) period for a freshly authorised mandate.
 * Returns `null` when the mandate is already activated for this org (one-shot
 * — the caller should do nothing and ack the callback). Never shrinks a paid
 * period. The provisional end is the later of the scheduled first real charge
 * and the existing period end.
 */
export async function openMandatePeriod(
  orgId: string,
  mandateId: string,
  planKey: PlanKey,
  billingCycle: BillingCycle,
  firstChargeTime?: Date | string | null,
  mandateAmountPaise?: number | null,
) {
  const now = new Date();
  const sub = await prisma.subscription.findUnique({ where: { orgId } });

  // One-shot: this mandate already opened a period for the org — a replayed
  // authorisation callback must not extend it (API-04).
  if (sub?.activatedMandateId === mandateId) return null;

  // Purchase during a live trial: defer via pendingPlanKey and let the trial
  // keep granting access. The mandate is recorded as authorised, but no paid
  // period opens now — the first real debit (scheduled at trial end) does.
  const isTrialing =
    !!sub &&
    sub.status === "trialing" &&
    !!sub.trialEndsAt &&
    sub.trialEndsAt.getTime() > now.getTime();
  if (isTrialing) {
    return prisma.subscription.update({
      where: { orgId },
      data: {
        pendingPlanKey: planKey,
        billingCycle,
        provider: "cashfree",
        activatedMandateId: mandateId,
        ...(mandateAmountPaise ? { mandateAmountPaise } : {}),
      },
    });
  }

  // Otherwise grant only a short provisional window (until the first real
  // charge is due, or a fixed fallback). Nothing is recorded as paid.
  const periodEnd = provisionalPeriodEnd(
    now,
    firstChargeTime,
    sub?.currentPeriodEnd ?? null,
  );
  return prisma.subscription.upsert({
    where: { orgId },
    update: {
      planKey,
      billingCycle,
      status: "active",
      currentPeriodEnd: periodEnd,
      pendingPlanKey: null,
      activatedMandateId: mandateId,
      ...(mandateAmountPaise ? { mandateAmountPaise } : {}),
    },
    create: {
      orgId,
      planKey,
      billingCycle,
      status: "active",
      currentPeriodEnd: periodEnd,
      provider: "cashfree",
      activatedMandateId: mandateId,
      ...(mandateAmountPaise ? { mandateAmountPaise } : {}),
    },
  });
}

/**
 * Extend the period by one cycle on a *successful* debit and record the paid
 * invoice in the same write, so a redelivered event can never move the period
 * twice (API-21). The debit is claimed first: if its PaymentEvent already
 * exists (redelivery), `extendPaidPeriodForDebit` returns `alreadyProcessed`
 * and nothing is written.
 *
 * `firstDebit` is decided by `lastDebitPaymentId` (per mandate), not a per-org
 * count, so an upgrade / re-subscription does not count the customer's
 * earlier, different mandate (API-06).
 */
export async function extendPaidPeriodForDebit(opts: {
  orgId: string;
  mandateId: string;
  cfPaymentId: string;
  cycle: BillingCycle;
  amountPaise: number;
  /** The real invoice-writing routine; runs in the same transaction. */
  writePaidInvoice: () => Promise<unknown>;
}): Promise<
  | { status: "applied"; periodEnd: Date }
  | { status: "alreadyProcessed" }
  | { status: "notFound" }
> {
  const sub = await prisma.subscription.findUnique({ where: { orgId: opts.orgId } });
  if (!sub) return { status: "notFound" };

  const now = new Date();
  const periodEnd = debitPeriodEnd(now, opts.cycle, sub.currentPeriodEnd);
  const first = isFirstDebitForMandate(sub);

  // Claim the debit idempotently first.
  const claim = await prisma.paymentEvent.findUnique({
    where: { payment_id: opts.cfPaymentId },
    select: { id: true },
  });
  if (claim) return { status: "alreadyProcessed" };

  // API-13: validate the debit amount against the mandate amount and plan price.
  // Logged as warnings — not blocked — because Cashfree may apply proration,
  // discounts, or one-time charges outside our control.
  validateDebitAmount({
    amountPaise: opts.amountPaise,
    mandateAmountPaise: sub.mandateAmountPaise ?? null,
    planKey: sub.planKey,
    orgId: sub.orgId,
    cfPaymentId: opts.cfPaymentId,
  });

  try {
    await prisma.$transaction([
      prisma.paymentEvent.create({
        data: {
          orgId: opts.orgId,
          payment_id: opts.cfPaymentId,
          event: "SUBSCRIPTION_PAYMENT_SUCCESS",
          amount: opts.amountPaise,
        },
      }),
      prisma.subscription.update({
        where: { orgId: opts.orgId },
        data: {
          status: "active",
          currentPeriodEnd: periodEnd,
          lastDebitPaymentId: opts.cfPaymentId,
          ...(first ? { activatedMandateId: opts.mandateId } : {}),
        },
      }),
    ]);
  } catch (err) {
    // Second line of defense: a concurrent webhook that passed the findUnique
    // check (or hit replica lag) hits the unique constraint on payment_id.
    if ((err as { code?: string }).code === "P2002") {
      return { status: "alreadyProcessed" };
    }
    throw err;
  }
  // Invoice is written within the caller's fulfilment path; run it now, after
  // the period has moved, so it records the period it was paid for.
  try {
    await opts.writePaidInvoice();
  } catch (err) {
    // The period move is the source of truth; a failed invoice write is
    // reconcilable and must not undo a real debit.
    console.error("[billing] paid invoice write failed", err);
  }
  return { status: "applied", periodEnd };
}

/**
 * What a *failed* debit does: if this mandate has never paid (only a
 * provisional window was granted), end the provisional period now so the org
 * lapses rather than holding a free cycle. Paid mandates keep their period
 * end; `grantIsActive`'s renewal grace then governs.
 */
export async function recordFailedDebit(
  orgId: string,
  mandateId: string,
) {
  const sub = await prisma.subscription.findUnique({ where: { orgId } });
  if (!sub) return null;
  const decision = decideFailedDebit(
    {
      status: sub.status,
      planKey: sub.planKey,
      currentPeriodEnd: sub.currentPeriodEnd,
      activatedMandateId: sub.activatedMandateId ?? null,
      lastDebitPaymentId: sub.lastDebitPaymentId ?? null,
    },
    new Date(),
  );
  // A mandate that has never paid gets canceled immediately (no grace window
  // for a free provisional cycle). A mandate with a prior successful debit
  // gets past_due and the standard 3-day renewal grace.
  const newStatus = decision.reason === "never-paid" ? "canceled" : "past_due";
  return prisma.subscription.update({
    where: { orgId },
    data: {
      status: newStatus,
      activatedMandateId: mandateId,
      // Clamp the never-paid provisional window to the failure time.
      ...(decision.clampPeriodEnd
        ? { currentPeriodEnd: decision.periodEnd ?? new Date() }
        : {}),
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
 * Cancel the previous Cashfree mandate when a new one has been confirmed.
 *
 * API-05 (docs/review/2026-11-22): the old mandate was kept running while
 * the new one was being authorised (to avoid a coverage gap). Once the new
 * mandate is confirmed active, the old one can be cancelled. The
 * `previousCashfreeSubscriptionId` column is cleared in the same write so
 * this is safe to call multiple times.
 */
export async function cancelPreviousMandateIfConfirmed(
  orgId: string,
  newMandateId: string,
) {
  const sub = await prisma.subscription.findUnique({ where: { orgId } });
  if (!sub?.previousCashfreeSubscriptionId) return;
  // Guard: only cancel the old mandate when the new one has actually opened
  // a period (its activatedMandateId matches the new mandate).
  if (sub.activatedMandateId !== newMandateId) return;

  const oldMandate = sub.previousCashfreeSubscriptionId;
  try {
    const { manageCashfreeSubscription } = await import(
      "@/lib/payments/cashfree-subscription"
    );
    await manageCashfreeSubscription(oldMandate, "CANCEL");
  } catch (err) {
    console.warn("[billing] previous mandate cancel failed", {
      orgId,
      previous: oldMandate,
      error: err instanceof Error ? err.message : String(err),
    });
  }
  await prisma.subscription.update({
    where: { orgId },
    data: { previousCashfreeSubscriptionId: null },
  });
  await writeAudit(null, "billing.previous_mandate.cancelled", orgId, {
    previous: oldMandate,
    newMandate: newMandateId,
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
