import type { PlanKey } from "@prisma/client";
import type { BillingCycle } from "@/lib/billing-plan-change";

/**
 * Billing activation model (API-03 / API-04 / API-06, docs/review/2026-11-22).
 *
 * The old model activated a *full* billing cycle — and wrote a "paid" invoice
 * — the moment a Cashfree Autopay mandate was *authorised* (a ₹1 refundable
 * authorisation, i.e. no money has moved). A customer could therefore get a
 * full cycle for free (API-03), replay the activation to mint further free
 * cycles (API-04), and get two cycles per debit on upgrades/renewals (API-06).
 *
 * The new model:
 *  - Authorisation grants only a short **provisional** window (until the
 *    first real debit is due) and records **nothing as paid**.
 *  - Activation is **one-shot per mandate** (`activatedMandateId`): a
 *    replayed authorisation callback for a mandate that has already opened a
 *    period does nothing.
 *  - A paid cycle and a paid invoice are produced **only** by a successful
 *    debit event (`cf_payment_id`, amount > 0), processed once and inside a
 *    transaction (API-21).
 *  - "First debit of a mandate" is judged per **mandate**
 *    (`lastDebitPaymentId`), not per org, so an upgrade/re-subscription does
 *    not count the customer's earlier, different mandate.
 *
 * These helpers are pure (a subscription snapshot in, a decision out) so the
 * billing path is unit-testable without a database.
 */

/** The provisional window granted on authorisation when Cashfree has not yet
 *  reported a concrete first-charge time — Cashfree's default is ~24h. */
export const PROVISIONAL_WINDOW_MS = 24 * 60 * 60 * 1000;

/** A subscription row, narrowed to the fields the decisions depend on. */
export type ActivationSnapshot = {
  status: string;
  planKey: string;
  /** End of the current paid/provisional period, or null. */
  currentPeriodEnd: Date | null;
  /** The mandate this row's period was last activated for (one-shot marker). */
  activatedMandateId: string | null;
  /** The real cf_payment_id of the last successful debit (null until paid). */
  lastDebitPaymentId: string | null;
};

export type MandateActivationDecision =
  /** This mandate already opened a period for the org — do NOT move it again. */
  | { activate: false; reason: "already-activated" }
  /** Grant a provisional window for this mandate; nothing is recorded as paid. */
  | {
      activate: true;
      currentPeriodEnd: Date;
      setActivatedMandateId: string;
      planKey: PlanKey;
      billingCycle: BillingCycle;
      provisional: true;
    };

function toDate(v: Date | string | null | undefined): Date | null {
  if (v == null) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isFinite(d.getTime()) ? d : null;
}

/**
 * Decide what a mandate *authorisation* does to the org's period.
 *
 * One-shot: if `activatedMandateId` already equals this mandate, the period
 * was opened by this mandate and a replayed callback must not extend it
 * (API-04). Otherwise grant a provisional window — the later of the first
 * real-charge time and the existing period end (never shrinks paid access).
 */
export function decideMandateActivation(
  sub: ActivationSnapshot,
  mandateId: string,
  now: Date,
  planKey: PlanKey,
  billingCycle: BillingCycle,
  firstChargeTime?: Date | string | null,
): MandateActivationDecision {
  if (sub.activatedMandateId === mandateId) {
    return { activate: false, reason: "already-activated" };
  }
  return {
    activate: true,
    currentPeriodEnd: provisionalPeriodEnd(now, firstChargeTime, sub.currentPeriodEnd),
    setActivatedMandateId: mandateId,
    planKey,
    billingCycle,
    provisional: true,
  };
}

/**
 * The provisional end on authorisation: the later of the scheduled first real
 * charge and the existing period end. Without a first-charge time, fall back
 * to `now + PROVISIONAL_WINDOW_MS`. Never shrinks existing paid access.
 */
export function provisionalPeriodEnd(
  now: Date,
  firstChargeTime: Date | string | null | undefined,
  existingEnd: Date | null,
): Date {
  const candidate = toDate(firstChargeTime) ?? new Date(now.getTime() + PROVISIONAL_WINDOW_MS);
  const end = toDate(existingEnd);
  return end && end.getTime() > candidate.getTime() ? end : candidate;
}

/** Length of one billing period from `from` (a copy of billing.ts' helper). */
export function addCycle(from: Date, cycle: BillingCycle): Date {
  const end = new Date(from);
  if (cycle === "annual") end.setFullYear(end.getFullYear() + 1);
  else end.setMonth(end.getMonth() + 1);
  return end;
}

/**
 * Decide what a *successful debit* does to the period. A debit opens or
 * extends exactly one cycle, anchored at the later of now and the current
 * period end (never shrinks). The first debit of a mandate and a renewal use
 * the same formula — the provisional window set on authorisation is what
 * keeps a single debit from becoming two cycles (API-06).
 */
export function debitPeriodEnd(
  now: Date,
  cycle: BillingCycle,
  existingEnd: Date | null,
): Date {
  const end = toDate(existingEnd);
  const base = end && end.getTime() > now.getTime() ? end : now;
  return addCycle(base, cycle);
}

/** True when this mandate has no successful debit recorded yet. */
export function isFirstDebitForMandate(sub: ActivationSnapshot): boolean {
  return sub.lastDebitPaymentId == null;
}

export type FailedDebitDecision =
  | { clampPeriodEnd: boolean; periodEnd: Date | null; reason: "never-paid" }
  | { clampPeriodEnd: false; reason: "paid" };

/**
 * What a *failed* debit does to the period. If the mandate has never paid
 * (only a provisional window was granted), end the provisional period now so
 * the org lapses instead of holding a free cycle. If it has paid before, the
 * existing period end is left for `grantIsActive`'s renewal grace to govern.
 */
export function decideFailedDebit(
  sub: ActivationSnapshot,
  now: Date,
): FailedDebitDecision {
  if (isFirstDebitForMandate(sub)) {
    return { clampPeriodEnd: true, periodEnd: now, reason: "never-paid" };
  }
  return { clampPeriodEnd: false, reason: "paid" };
}
