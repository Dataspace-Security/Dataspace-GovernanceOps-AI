import { prisma } from "@/lib/prisma";
import { buildPaymentEventNotes } from "@/lib/payments/payment-history";
import type { Prisma, BillingCycle, PlanKey } from "@prisma/client";

type DbClient = Prisma.TransactionClient;

type RecordOpts = {
  orgId: string;
  subscriptionId: string;
  planKey: PlanKey;
  billingCycle: BillingCycle;
  /** Amount in paise. When omitted, resolved from the plan row. */
  amountPaise?: number;
  /** Stable id for PaymentEvent / Invoice when Cashfree has no charge yet. */
  paymentId: string;
  cashfreeOrderId?: string | null;
  periodStart?: Date;
  periodEnd?: Date;
  /** When true, period starts at trialEndsAt (purchase during trial). */
  deferred?: boolean;
  trialEndsAt?: Date | null;
  event?: string;
  method?: string | null;
  /**
   * API-21 (docs/review/2026-11-22): run against a transaction client so the
   * invoice lands atomically with the period move that paid for it.
   */
  client?: DbClient;
  /**
   * The debit path claims the payment (writes the PaymentEvent) itself, as
   * its atomic idempotency guard — skip the second PaymentEvent write here.
   */
  skipPaymentEvent?: boolean;
};

function periodForCycle(
  cycle: BillingCycle,
  start: Date,
): { periodStart: Date; periodEnd: Date } {
  const periodStart = new Date(start);
  const periodEnd = new Date(start);
  if (cycle === "annual") periodEnd.setFullYear(periodEnd.getFullYear() + 1);
  else periodEnd.setMonth(periodEnd.getMonth() + 1);
  return { periodStart, periodEnd };
}

/**
 * Create (or refresh) a paid invoice (+ payment event) for a subscription
 * period. Used by the Autopay confirmation path and the native debit webhook.
 *
 * API-03/21 (docs/review/2026-11-22): only real charges reach this on the
 * recurring path — mandate authorisation grants a provisional period and
 * records nothing as paid.
 */
export async function recordSubscriptionInvoice(opts: RecordOpts) {
  const db = opts.client ?? prisma;
  const cycle = opts.billingCycle === "annual" ? "annual" : "monthly";
  const start =
    opts.deferred && opts.trialEndsAt
      ? new Date(opts.trialEndsAt)
      : (opts.periodStart ?? new Date());
  const { periodStart, periodEnd } = opts.periodEnd
    ? {
        periodStart: opts.periodStart ?? start,
        periodEnd: opts.periodEnd,
      }
    : periodForCycle(cycle, start);

  let amountPaise = opts.amountPaise;
  if (amountPaise == null || amountPaise <= 0) {
    const plan = await db.plan.findUnique({
      where: { key: opts.planKey },
      select: { priceMonthly: true, priceAnnual: true },
    });
    amountPaise =
      cycle === "annual" ? (plan?.priceAnnual ?? 0) : (plan?.priceMonthly ?? 0);
  }

  if (!opts.skipPaymentEvent) {
    try {
      await db.paymentEvent.upsert({
        where: { payment_id: opts.paymentId },
        create: {
          orgId: opts.orgId,
          order_id: opts.cashfreeOrderId ?? null,
          payment_id: opts.paymentId,
          event:
            opts.event ??
            (opts.deferred
              ? "billing.subscription_invoice_deferred"
              : "billing.subscription_invoice"),
          amount: amountPaise,
          notes: buildPaymentEventNotes({
            orgId: opts.orgId,
            provider: "cashfree",
            planKey: opts.planKey,
            billingCycle: cycle,
            periodStart: periodStart.toISOString(),
            periodEnd: periodEnd.toISOString(),
            method: opts.method ?? undefined,
          }),
        },
        update: {
          event:
            opts.event ??
            (opts.deferred
              ? "billing.subscription_invoice_deferred"
              : "billing.subscription_invoice"),
          amount: amountPaise,
        },
      });
    } catch (err) {
      console.error("[invoices/record] paymentEvent upsert failed", err);
    }
  }

  try {
    // Prefer payment-id uniqueness when Cashfree provides a real charge id.
    const byPayment = await db.invoice.findUnique({
      where: { cashfreePaymentId: opts.paymentId },
    });
    if (byPayment) {
      return db.invoice.update({
        where: { id: byPayment.id },
        data: {
          status: "paid",
          paidAt: byPayment.paidAt ?? new Date(),
          amountPaise,
          subscriptionId: opts.subscriptionId,
          periodStart,
          periodEnd,
        },
      });
    }

    if (opts.cashfreeOrderId) {
      const byOrder = await db.invoice.findUnique({
        where: { cashfreeOrderId: opts.cashfreeOrderId },
      });
      if (byOrder) {
        return db.invoice.update({
          where: { id: byOrder.id },
          data: {
            status: "paid",
            paidAt: byOrder.paidAt ?? new Date(),
            amountPaise,
            cashfreePaymentId: opts.paymentId,
            subscriptionId: opts.subscriptionId,
            periodStart,
            periodEnd,
          },
        });
      }
    }

    const existingPeriod = await db.invoice.findFirst({
      where: {
        subscriptionId: opts.subscriptionId,
        periodStart,
        periodEnd,
      },
    });
    if (existingPeriod) {
      return db.invoice.update({
        where: { id: existingPeriod.id },
        data: {
          status: "paid",
          paidAt: existingPeriod.paidAt ?? new Date(),
          amountPaise,
          cashfreePaymentId: existingPeriod.cashfreePaymentId ?? opts.paymentId,
          cashfreeOrderId:
            existingPeriod.cashfreeOrderId ?? opts.cashfreeOrderId ?? null,
        },
      });
    }

    return await db.invoice.create({
      data: {
        orgId: opts.orgId,
        subscriptionId: opts.subscriptionId,
        planKey: opts.planKey,
        billingCycle: cycle,
        status: "paid",
        amountPaise,
        currency: "INR",
        periodStart,
        periodEnd,
        paidAt: new Date(),
        cashfreePaymentId: opts.paymentId,
        cashfreeOrderId: opts.cashfreeOrderId ?? null,
      },
    });
  } catch (err) {
    console.error("[invoices/record] invoice upsert failed", err);
    return null;
  }
}

/**
 * Derive the current billing period from a subscription's period end.
 */
export function periodFromSubscriptionEnd(
  currentPeriodEnd: Date,
  billingCycle: BillingCycle,
): { periodStart: Date; periodEnd: Date } {
  const periodEnd = new Date(currentPeriodEnd);
  const periodStart = new Date(currentPeriodEnd);
  if (billingCycle === "annual") {
    periodStart.setFullYear(periodStart.getFullYear() - 1);
  } else {
    periodStart.setMonth(periodStart.getMonth() - 1);
  }
  return { periodStart, periodEnd };
}
