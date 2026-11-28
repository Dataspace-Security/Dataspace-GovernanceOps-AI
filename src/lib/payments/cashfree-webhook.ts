import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  openMandatePeriod,
  extendPaidPeriodForDebit,
  recordFailedDebit,
  activateSubscription,
  cancelPreviousMandateIfConfirmed,
} from "@/lib/billing";
import { verifyWebhookSignature } from "@/lib/payments/cashfree-signature";
import { parseMandateId } from "@/lib/payments/mandate-id";
import { parseReceipt, rupeesToPaise } from "@/lib/payments/receipt";
import { grantFrameworkEntitlement } from "@/lib/entitlements";
import {
  sendEmail,
  paymentReceiptEmail,
  paymentReceiptEmailFramework,
} from "@/lib/mail";
import { writeAudit } from "@/lib/audit";
import { FRAMEWORK_PRODUCTS } from "@/lib/framework-catalog";
import { buildPaymentEventNotes } from "@/lib/payments/payment-history";
import {
  periodFromSubscriptionEnd,
  recordSubscriptionInvoice,
} from "@/lib/invoices/record";

type CashfreeWebhookPayment = {
  cf_payment_id?: string | number;
  payment_status?: string;
  payment_amount?: number;
  payment_method?: string;
};

type CashfreeWebhookOrder = {
  order_id?: string;
  order_note?: string;
  order_amount?: number;
  cf_order_id?: string | number;
};

type CashfreeWebhookEvent = {
  type?: string;
  data?: {
    order?: CashfreeWebhookOrder;
    payment?: CashfreeWebhookPayment;
    subscription?: Record<string, unknown>;
    subscription_details?: Record<string, unknown>;
    subscription_payment?: Record<string, unknown>;
    subscription_id?: string | number;
    cf_subscription_id?: string | number;
    subscription_status?: string;
  };
};

const SUCCESS_EVENT_TYPES = new Set([
  "PAYMENT_SUCCESS_WEBHOOK",
  "payment.captured",
  "order.paid",
]);

const REFUND_EVENT_TYPES = new Set([
  "PAYMENT_REFUND_WEBHOOK",
  "PAYMENT_CHARGEBACK_WEBHOOK",
]);

function logStructured(
  level: "error" | "warn" | "info",
  message: string,
  context: Record<string, unknown>,
) {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    source: "cashfree-webhook",
    message,
    ...context,
  };
  const out = JSON.stringify(payload);
  if (level === "error") console.error(out);
  else if (level === "warn") console.warn(out);
  else console.log(out);
}

export async function handleCashfreeWebhook(req: Request): Promise<Response> {
  try {
    return await processCashfreeWebhook(req);
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : String(error);
    const errStack = error instanceof Error ? error.stack : undefined;
    logStructured("error", "webhook handler crashed", {
      error: errMessage,
      stack: errStack,
    });
    // 5xx so Cashfree retries the delivery
    return NextResponse.json({ ok: false, error: errMessage }, { status: 500 });
  }
}

async function processCashfreeWebhook(req: Request): Promise<Response> {
  const raw = await req.text();

  const verification = verifyWebhookSignature(req.headers, raw, [
    process.env.CASHFREE_WEBHOOK_SECRET ?? "",
    process.env.CASHFREE_SECRET_KEY ?? "",
  ]);
  if (!verification.ok) {
    logStructured("warn", "webhook signature rejected", {
      reason: verification.reason,
    });
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: CashfreeWebhookEvent;
  try {
    event = JSON.parse(raw) as CashfreeWebhookEvent;
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }

  if (isNativeSubscriptionEvent(event)) {
    return await handleNativeSubscriptionEvent(event);
  }

  // Refund / chargeback — handled separately and ack'd with 200.
  if (event.type && REFUND_EVENT_TYPES.has(event.type)) {
    return await handleRefundEvent(event);
  }

  // Anything we don't care about — ack with 200 to stop Cashfree from retrying.
  if (!isSuccessEvent(event)) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const order = event.data?.order;
  const payment = event.data?.payment;
  const receipt = order?.order_note ?? order?.order_id ?? "";
  const parsed = parseReceipt(receipt);

  if (!order?.order_id || !payment?.cf_payment_id || !parsed) {
    return NextResponse.json({ ok: true, missing: true });
  }

  const paymentId = String(payment.cf_payment_id);
  const paymentAmountPaise = rupeesToPaise(
    payment.payment_amount ?? order.order_amount ?? 0,
  );
  const paymentAmountInr = paymentAmountPaise / 100;

  const existing = await prisma.paymentEvent.findUnique({
    where: { payment_id: paymentId },
  });
  if (existing) {
    return NextResponse.json({ ok: true, idempotent: true });
  }

  if (parsed.kind === "subscription") {
    const resolvedOrgId = await resolveOrgIdFromRef(parsed.orgRef);
    if (!resolvedOrgId) {
      logStructured("error", "subscription webhook org not found", {
        orgRef: parsed.orgRef,
        orderId: order.order_id,
      });
      return NextResponse.json(
        { ok: false, error: "org_not_found" },
        { status: 404 },
      );
    }

    const sub = await activateSubscription(
      resolvedOrgId,
      parsed.planKey as "starter" | "professional" | "enterprise",
      parsed.billingCycle,
      "cashfree",
    );

    const plan = await prisma.plan.findUnique({
      where: { key: parsed.planKey as never },
    });
    const org = await prisma.organization.findUnique({
      where: { id: resolvedOrgId },
    });

    try {
      await writeAudit(null, "billing.payment.captured", resolvedOrgId, {
        planKey: parsed.planKey,
        cycle: parsed.billingCycle,
        provider: "cashfree",
        cfOrderId: order.cf_order_id,
        cfPaymentId: payment.cf_payment_id,
      });
    } catch (auditErr) {
      console.error("[cashfree-webhook] audit write failed", auditErr);
    }

    // Auto-create (or mark paid) the Invoice record for this payment.
    try {
      const periodStart = new Date();
      const periodEnd = getPeriodEnd(parsed.billingCycle);
      const amount = paymentAmountPaise;
      const cfOrderId = String(order.cf_order_id ?? "");

      await prisma.invoice.upsert({
        where: { cashfreeOrderId: cfOrderId },
        create: {
          orgId: resolvedOrgId,
          subscriptionId: sub.id,
          planKey: parsed.planKey as never,
          billingCycle: parsed.billingCycle,
          status: "paid",
          amountPaise: amount,
          currency: "INR",
          periodStart,
          periodEnd,
          paidAt: new Date(),
          cashfreeOrderId: cfOrderId,
          cashfreePaymentId: paymentId,
        },
        update: {
          status: "paid",
          paidAt: new Date(),
        },
      });
    } catch (invoiceErr) {
      console.error("[cashfree-webhook] invoice create failed", invoiceErr);
    }

    if (plan && org?.billingEmail) {
      const { subject, html } = paymentReceiptEmail(
        plan.name,
        paymentAmountInr,
        order.order_id,
        parsed.billingCycle,
      );
      await sendEmail({ to: org.billingEmail, subject, html }).catch((error) =>
        console.error("[payments/webhook] receipt email failed", error),
      );
    }

    await prisma.paymentEvent.upsert({
      where: { payment_id: paymentId },
      create: {
        orgId: resolvedOrgId,
        order_id: order.order_id,
        payment_id: paymentId,
        event: event.type ?? "unknown",
        amount: paymentAmountPaise,
        notes: buildPaymentEventNotes({
          provider: "cashfree",
          planKey: parsed.planKey,
          billingCycle: parsed.billingCycle,
          periodStart: new Date().toISOString(),
          periodEnd: getPeriodEnd(parsed.billingCycle).toISOString(),
          method: payment.payment_method ?? undefined,
        }),
      },
      update: {
        event: event.type ?? "unknown",
        amount: paymentAmountPaise,
      },
    });

    return NextResponse.json({ ok: true });
  }

  // Framework flow: one-time purchase (or trial), NOT a subscription.
  const framework = FRAMEWORK_PRODUCTS.find(
    (item) => item.key === parsed.frameworkKey,
  );
  if (!framework) {
    logStructured("error", "framework webhook for unknown product", {
      frameworkKey: parsed.frameworkKey,
      orderId: order.order_id,
    });
    return NextResponse.json({ ok: true, ignored: true });
  }
  const frameworkOrgId = await resolveOrgIdFromRef(parsed.orgRef);
  if (!frameworkOrgId) {
    logStructured("error", "framework webhook org not found", {
      orgRef: parsed.orgRef,
      orderId: order.order_id,
    });
    return NextResponse.json(
      { ok: false, error: "org_not_found" },
      { status: 404 },
    );
  }
  const entitlementMode = parsed.mode === "trial" ? "trial" : "purchase";
  const entitlementStatus = parsed.mode === "trial" ? "trialing" : "active";
  const entitlementExpiresAt = getFrameworkExpiry(parsed.mode);

  await grantFrameworkEntitlement(
    frameworkOrgId,
    parsed.frameworkKey,
    entitlementMode,
    entitlementExpiresAt,
    entitlementStatus,
  );

  try {
    await writeAudit(
      null,
      "framework.payment.captured",
      `${frameworkOrgId}:${parsed.frameworkKey}`,
      {
        mode: parsed.mode,
        provider: "cashfree",
        cfOrderId: order.cf_order_id,
        cfPaymentId: payment.cf_payment_id,
      },
    );
  } catch (auditErr) {
    console.error("[cashfree-webhook] audit write failed", auditErr);
  }

  if (framework.priceInr > 0) {
    const org = await prisma.organization.findUnique({
      where: { id: frameworkOrgId },
    });
    if (org?.billingEmail) {
      const { subject, html } = paymentReceiptEmailFramework(
        framework.name,
        paymentAmountInr,
        order.order_id,
      );
      await sendEmail({ to: org.billingEmail, subject, html }).catch((error) =>
        console.error(
          "[payments/webhook] framework receipt email failed",
          error,
        ),
      );
    }

    // API-27: create an invoice for the paid framework add-on purchase.
    try {
      const periodStart = new Date();
      const periodEnd = new Date(periodStart);
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
      await prisma.invoice.create({
        data: {
          orgId: frameworkOrgId,
          planKey: framework.key as never,
          billingCycle: "annual",
          status: "paid",
          amountPaise: paymentAmountPaise,
          currency: "INR",
          periodStart,
          periodEnd,
          paidAt: new Date(),
          cashfreeOrderId: String(order.cf_order_id ?? ""),
          cashfreePaymentId: paymentId,
        },
      });
    } catch (invoiceErr) {
      console.error("[cashfree-webhook] framework invoice create failed", invoiceErr);
    }
  }

  await prisma.paymentEvent.upsert({
    where: { payment_id: paymentId },
    create: {
      orgId: frameworkOrgId,
      order_id: order.order_id,
      payment_id: paymentId,
      event: event.type ?? "unknown",
      amount: paymentAmountPaise,
      notes: buildPaymentEventNotes({
        provider: "cashfree",
        frameworkKey: parsed.frameworkKey,
        method: payment.payment_method ?? undefined,
      }),
    },
    update: {
      event: event.type ?? "unknown",
      amount: paymentAmountPaise,
    },
  });

  return NextResponse.json({ ok: true });
}

async function handleRefundEvent(
  event: CashfreeWebhookEvent,
): Promise<Response> {
  const order = event.data?.order;
  const payment = event.data?.payment;
  const cashfreeOrderId = order?.cf_order_id ? String(order.cf_order_id) : null;
  // API-08: refund amount distinguishes partial from full refunds.
  const refundAmount = payment?.payment_amount ?? order?.order_amount ?? 0;

  logStructured("info", "received refund/chargeback event", {
    type: event.type,
    cashfreeOrderId,
    refundAmount,
  });

  if (!cashfreeOrderId) {
    logStructured("warn", "refund event without cf_order_id", {
      type: event.type,
    });
    return NextResponse.json({ ok: true, ignored: true });
  }

  const invoice = await prisma.invoice.findUnique({
    where: { cashfreeOrderId },
  });

  if (!invoice) {
    logStructured("warn", "refund received for unknown invoice", {
      type: event.type,
      cashfreeOrderId,
    });
    return NextResponse.json({ ok: true, ignored: true });
  }

  // API-08: a partial refund only voids the invoice; the subscription stays
  // active. A full refund voids the invoice and cancels the mandate, then
  // falls the org to Free. One-time framework purchases are only voided.
  const isFullRefund = refundAmount >= invoice.amountPaise;
  const isSubscription = isFullRefund
    && (invoice.billingCycle !== "annual" || invoice.planKey === "free"
      ? false
      : await prisma.subscription.findFirst({
          where: {
            OR: [
              { cashfreeSubscriptionId: { endsWith: invoice.cashfreeOrderId ?? "" } },
            ],
          },
        }).then(s => s != null));

  await prisma.invoice.update({
    where: { id: invoice.id },
    data: { status: "void" },
  });

  if (isSubscription) {
    const sub = await prisma.subscription.findFirst({
      where: { invoices: { some: { id: invoice.id } } },
    });
    if (sub?.cashfreeSubscriptionId) {
      try {
        const { manageCashfreeSubscription } = await import(
          "@/lib/payments/cashfree-subscription"
        );
        await manageCashfreeSubscription(sub.cashfreeSubscriptionId, "CANCEL");
      } catch {
        // Best-effort; the voided invoice is the source of truth.
      }
    }
    await activateSubscription(invoice.orgId, "free", "monthly", "manual", {
      startImmediately: true,
      compExpiresAt: null,
    });
  }

  try {
    await writeAudit(null, "billing.payment.refunded", invoice.orgId, {
      invoiceId: invoice.id,
      eventType: event.type,
      cashfreeOrderId,
      subscriptionCancelled: isSubscription,
    });
  } catch (auditErr) {
    console.error("[cashfree-webhook] audit write failed", auditErr);
  }

  logStructured("info", "invoice voided due to refund/chargeback", {
    invoiceId: invoice.id,
    orgId: invoice.orgId,
    type: event.type,
    subscriptionCancelled: isSubscription,
  });

  return NextResponse.json({ ok: true, voided: invoice.id });
}

function isSuccessEvent(event: CashfreeWebhookEvent): boolean {
  if (event.type && SUCCESS_EVENT_TYPES.has(event.type)) return true;
  const paymentStatus = event.data?.payment?.payment_status?.toUpperCase();
  return paymentStatus === "SUCCESS" || paymentStatus === "SUCCESSFUL";
}

function isNativeSubscriptionEvent(event: CashfreeWebhookEvent): boolean {
  const type = (event.type ?? "").toUpperCase();
  return type.includes("SUBSCRIPTION") || Boolean(event.data?.subscription);
}

async function handleNativeSubscriptionEvent(
  event: CashfreeWebhookEvent,
): Promise<Response> {
  const data = event.data;
  const remote = (data?.subscription ??
    data?.subscription_details ??
    {}) as Record<string, unknown>;
  // Subscription webhooks use `data` itself for payment events, while some
  // older payloads wrap it in `payment` or `subscription_payment`.
  const payment = (data?.subscription_payment ??
    data?.payment ??
    data ??
    {}) as Record<string, unknown>;
  const merchantId = String(
    remote.subscription_id ??
      payment.subscription_id ??
      data?.subscription_id ??
      "",
  );
  const authorization = (payment.authorization_details ??
    remote.authorization_details ??
    {}) as Record<string, unknown>;
  const cfIdValue =
    remote.cf_subscription_id ??
    payment.cf_subscription_id ??
    data?.cf_subscription_id;
  const cfId = cfIdValue == null ? null : String(cfIdValue);
  if (!merchantId && !cfId)
    return NextResponse.json({ ok: true, missing: true });

  const sub = await prisma.subscription.findFirst({
    where: merchantId
      ? { cashfreeSubscriptionId: merchantId }
      : { cashfreeCfSubscriptionId: cfId },
  });
  if (!sub) {
    logStructured(
      "warn",
      "native subscription webhook for unknown subscription",
      { merchantId, cfId, type: event.type },
    );
    return NextResponse.json({ ok: true, ignored: true });
  }

  const eventType = String(event.type ?? "").toUpperCase();
  const subscriptionStatus = String(
    remote.subscription_status ?? data?.subscription_status ?? "",
  ).toUpperCase();
  const authorizationStatus = String(
    authorization.authorization_status ??
      authorization.authorizationStatus ??
      "",
  ).toUpperCase();
  const status =
    eventType === "SUBSCRIPTION_AUTH_STATUS"
      ? authorizationStatus || subscriptionStatus
      : subscriptionStatus || authorizationStatus;
  const statusSuccess = ["ACTIVE", "SUCCESS"].includes(status);
  const active =
    (eventType === "SUBSCRIPTION_STATUS_CHANGED" ||
      eventType === "SUBSCRIPTION_AUTH_STATUS" ||
      eventType === "SUBSCRIPTION_PAYMENT_SUCCESS") &&
    statusSuccess;
  const terminal = [
    "CANCELLED",
    "CUSTOMER_CANCELLED",
    "COMPLETED",
    "EXPIRED",
    "LINK_EXPIRED",
    "CARD_EXPIRED",
  ].includes(status);
  // BANK_APPROVAL_PENDING is normal right after mandate setup — do not mark past_due.
  const pastDue =
    status === "ON_HOLD" ||
    ["SUBSCRIPTION_PAYMENT_FAILED", "SUBSCRIPTION_PAYMENT_CANCELLED"].includes(
      eventType,
    );

  if (cfId && cfId !== sub.cashfreeCfSubscriptionId) {
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { cashfreeCfSubscriptionId: cfId },
    });
  }
  // The purchased plan is encoded in the mandate id — never inferred from
  // mutable DB state, so an unauthorised mandate cannot change the plan.
  const mandate = parseMandateId(merchantId || sub.cashfreeSubscriptionId);
  const planKey = mandate?.planKey ?? sub.pendingPlanKey ?? sub.planKey;
  const cycle =
    mandate?.billingCycle ??
    (sub.billingCycle === "annual" ? "annual" : "monthly");
  const isRenewalDebit =
    eventType === "SUBSCRIPTION_PAYMENT_SUCCESS" &&
    String(payment.payment_type ?? "").toUpperCase() !== "AUTH";

  if (active && !isRenewalDebit) {
    // API-03/API-04 (docs/review/2026-11-22): mandate authorisation is a
    // refundable ₹1 charge — grant only a short provisional window (until the
    // first real debit is due) and record nothing as paid. Activation is
    // one-shot per mandate (activatedMandateId), so a replayed callback
    // cannot mint another free cycle. The full paid period + paid invoice
    // come from the successful debit webhook.
    const mandateId = merchantId || sub.cashfreeSubscriptionId || "";
    // API-13: capture the mandate amount from the authorization_details so
    // each debit can be validated against the agreed amount.
    const authAmountRaw =
      typeof authorization.authorization_amount === "number"
        ? authorization.authorization_amount
        : null;
    const mandateAmountPaise =
      authAmountRaw != null ? Math.round(authAmountRaw * 100) : null;
    const activated = await openMandatePeriod(
      sub.orgId,
      mandateId,
      planKey,
      cycle,
      remote.nextScheduleDate
        ? new Date(String(remote.nextScheduleDate))
        : null,
      mandateAmountPaise,
    );
    if (activated !== null) {
      // API-05: the old mandate can now be cancelled — the new one has
      // confirmed authorisation and the org has coverage.
      await cancelPreviousMandateIfConfirmed(sub.orgId, mandateId);
    }
    if (activated === null) {
      // One-shot: this mandate already opened a period — nothing to do.
    } else if (planKey !== "free") {
      const deferred = activated.status === "trialing";
      if (!deferred) {
        const period =
          activated.currentPeriodEnd && !deferred
            ? periodFromSubscriptionEnd(activated.currentPeriodEnd, cycle)
            : undefined;
        await recordSubscriptionInvoice({
          orgId: sub.orgId,
          subscriptionId: activated.id,
          planKey,
          billingCycle: cycle,
          paymentId: `autopay_${mandateId}`,
          deferred,
          trialEndsAt: activated.trialEndsAt,
          periodStart: period?.periodStart,
          periodEnd: period?.periodEnd,
          event: "billing.subscription.webhook_activated",
        });
      }
    }
  } else if (terminal) {
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { status: "canceled" },
    });
  } else if (pastDue) {
    // API-03 (docs/review/2026-11-22): a failed debit that has never paid
    // must clamp the provisional period to the failure time so the org
    // lapses; paid mandates keep their end for the renewal grace window.
    await recordFailedDebit(sub.orgId, merchantId || sub.cashfreeSubscriptionId || "");
  }

  const paymentId = payment.payment_id ?? payment.cf_payment_id;
  const amountPaise = rupeesToPaise(
    payment.payment_amount ?? payment.amount ?? 0,
  );
  if (isRenewalDebit && paymentId && amountPaise > 0) {
    // API-21: extendPaidPeriodForDebit claims the PaymentEvent inside the
    // transaction — a redelivered event returns "alreadyProcessed" and the
    // period is extended only once.  The invoice is written after the period
    // move so it records the correct window.
    const cfPaymentId = String(paymentId);
    const mandateId = merchantId || sub.cashfreeSubscriptionId || "";
    const result = await extendPaidPeriodForDebit({
      orgId: sub.orgId,
      mandateId,
      cfPaymentId,
      cycle,
      amountPaise,
      writePaidInvoice: async () => {
        const updated = await prisma.subscription.findUnique({
          where: { orgId: sub.orgId },
          select: { currentPeriodEnd: true },
        });
        const invPeriod = updated?.currentPeriodEnd
          ? periodFromSubscriptionEnd(updated.currentPeriodEnd, cycle)
          : undefined;
        await recordSubscriptionInvoice({
          orgId: sub.orgId,
          subscriptionId: sub.id,
          planKey,
          billingCycle: cycle,
          amountPaise,
          paymentId: cfPaymentId,
          periodStart: invPeriod?.periodStart,
          periodEnd: invPeriod?.periodEnd,
          event: String(event.type ?? "SUBSCRIPTION_PAYMENT_SUCCESS"),
          method: String(payment.payment_method ?? ""),
        });
      },
    });
    // extendPaidPeriodForDebit returns "alreadyProcessed" on redelivery —
    // ack with 200, the transaction inside already handled everything else.
  }
  await writeAudit(null, "billing.subscription.webhook", sub.orgId, {
    type: event.type,
    subscriptionId: merchantId || sub.cashfreeSubscriptionId,
    cfSubscriptionId: cfId,
    status,
  });
  return NextResponse.json({ ok: true });
}

function getPeriodEnd(cycle: "monthly" | "annual"): Date {
  const end = new Date();
  if (cycle === "annual") end.setFullYear(end.getFullYear() + 1);
  else end.setMonth(end.getMonth() + 1);
  return end;
}

async function resolveOrgIdFromRef(orgRef: string): Promise<string | null> {
  const exact = await prisma.organization.findUnique({
    where: { id: orgRef },
    select: { id: true },
  });
  if (exact) return exact.id;
  // Legacy receipts used the last 8 characters of the org cuid.
  if (orgRef.length >= 6 && orgRef.length <= 12) {
    const match = await prisma.organization.findFirst({
      where: { id: { endsWith: orgRef } },
      select: { id: true },
    });
    return match?.id ?? null;
  }
  return null;
}

function getFrameworkExpiry(mode: "trial" | "buy"): Date {
  const days = mode === "trial" ? 14 : 365;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}
