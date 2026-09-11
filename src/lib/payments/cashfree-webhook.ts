import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { activateSubscription } from "@/lib/billing";
import { grantFrameworkEntitlement } from "@/lib/entitlements";
import {
  sendEmail,
  paymentReceiptEmail,
  paymentReceiptEmailFramework,
} from "@/lib/mail";
import { writeAudit } from "@/lib/audit";
import { FRAMEWORK_PRODUCTS } from "@/lib/framework-catalog";
import { buildPaymentEventNotes } from "@/lib/payments/payment-history";
import { parseSubscriptionOrderId } from "@/lib/payments/subscription-order";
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

type ParsedReceipt =
  | {
      kind: "subscription";
      orgId: string;
      planKey: string;
      billingCycle: "monthly" | "annual";
    }
  | {
      kind: "framework";
      orgId: string;
      frameworkKey: string;
      mode: "trial" | "buy";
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

const SIGNATURE_HEADERS = [
  {
    signature: "x-webhook-signature",
    timestamp: "x-webhook-timestamp",
    format: "official" as const,
  },
  {
    signature: "x-cashfree-signature",
    timestamp: "x-cashfree-timestamp",
    format: "official" as const,
  },
  {
    signature: "x-cashfree-signature",
    timestamp: "x-cashfree-timestamp",
    format: "legacy-hex" as const,
  },
];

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

  if (!verifyCashfreeWebhook(req.headers, raw)) {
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
  const paymentAmountPaise = Math.round(
    Number(payment.payment_amount ?? order.order_amount ?? 0),
  );
  const paymentAmountInr = paymentAmountPaise / 100;

  const existing = await prisma.paymentEvent.findUnique({
    where: { payment_id: paymentId },
  });
  if (existing) {
    return NextResponse.json({ ok: true, idempotent: true });
  }

  if (parsed.kind === "subscription") {
    const resolvedOrgId = await resolveOrgIdFromRef(parsed.orgId);
    if (!resolvedOrgId) {
      logStructured("error", "subscription webhook org not found", {
        orgRef: parsed.orgId,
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
  const entitlementMode = parsed.mode === "trial" ? "trial" : "purchase";
  const entitlementStatus = parsed.mode === "trial" ? "trialing" : "active";
  const entitlementExpiresAt = getFrameworkExpiry(parsed.mode);

  await grantFrameworkEntitlement(
    parsed.orgId,
    parsed.frameworkKey,
    entitlementMode,
    entitlementExpiresAt,
    entitlementStatus,
  );

  try {
    await writeAudit(
      null,
      "framework.payment.captured",
      `${parsed.orgId}:${parsed.frameworkKey}`,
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

  if (framework && framework.priceInr > 0) {
    const org = await prisma.organization.findUnique({
      where: { id: parsed.orgId },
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
  }

  await prisma.paymentEvent.upsert({
    where: { payment_id: paymentId },
    create: {
      orgId: parsed.orgId,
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

  logStructured("info", "received refund/chargeback event", {
    type: event.type,
    cashfreeOrderId,
  });

  // Mark the invoice as void if we can find it by cf_order_id.
  // If no matching invoice exists (e.g. a framework one-time purchase), we
  // still ack with 200 — Cashfree doesn't need to retry.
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

  await prisma.invoice.update({
    where: { id: invoice.id },
    data: { status: "void" },
  });

  try {
    await writeAudit(null, "billing.payment.refunded", invoice.orgId, {
      invoiceId: invoice.id,
      eventType: event.type,
      cashfreeOrderId,
    });
  } catch (auditErr) {
    console.error("[cashfree-webhook] audit write failed", auditErr);
  }

  logStructured("info", "invoice voided due to refund/chargeback", {
    invoiceId: invoice.id,
    orgId: invoice.orgId,
    type: event.type,
  });

  return NextResponse.json({ ok: true, voided: invoice.id });
}

function verifyCashfreeWebhook(headers: Headers, rawBody: string): boolean {
  const secret = process.env.CASHFREE_SECRET_KEY;
  if (!secret) return false;

  for (const candidate of SIGNATURE_HEADERS) {
    const signature = headers.get(candidate.signature);
    const timestamp = headers.get(candidate.timestamp);
    if (!signature || !timestamp) continue;

    // Reject timestamps that are too old (or malformed) to prevent replay attacks.
    // Cashfree allows a small tolerance window; we accept ±5 minutes.
    // Timestamps may arrive as ISO strings, Unix seconds, or Unix milliseconds.
    const numericTs = Number(timestamp);
    const eventTime =
      Number.isFinite(numericTs) && numericTs > 1_000_000_000_000
        ? numericTs // already milliseconds
        : Number.isFinite(numericTs)
          ? numericTs * 1000 // seconds → ms
          : new Date(timestamp).getTime(); // ISO string fallback
    const now = Date.now();
    if (
      !Number.isFinite(eventTime) ||
      Math.abs(now - eventTime) > 5 * 60 * 1000
    ) {
      logStructured("warn", "webhook timestamp out of range", {
        timestamp,
        deltaMs: Number.isFinite(eventTime) ? Math.abs(now - eventTime) : null,
      });
      continue;
    }

    if (
      candidate.format === "official" &&
      matchesSignature(signature, signWebhook(secret, timestamp, rawBody))
    ) {
      return true;
    }

    if (
      candidate.format === "legacy-hex" &&
      matchesSignature(signature, signLegacyWebhook(secret, timestamp, rawBody))
    ) {
      return true;
    }
  }

  return false;
}

function signWebhook(
  secret: string,
  timestamp: string,
  rawBody: string,
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("base64");
}

function signLegacyWebhook(
  secret: string,
  timestamp: string,
  rawBody: string,
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}${rawBody}`)
    .digest("hex");
}

function matchesSignature(expected: string, actual: string): boolean {
  const left = Buffer.from(expected);
  const right = Buffer.from(actual);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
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
  if (active) {
    const planKey = sub.pendingPlanKey ?? sub.planKey;
    const cycle = sub.billingCycle === "annual" ? "annual" : "monthly";
    const activated = await activateSubscription(
      sub.orgId,
      planKey,
      cycle,
      "cashfree",
    );
    // Mandate / auth success can activate the plan before the first debit.
    // Ensure an invoice exists so Billing is not empty until the charge webhook.
    if (planKey !== "free") {
      const deferred = activated.status === "trialing";
      const period =
        !deferred && activated.currentPeriodEnd
          ? periodFromSubscriptionEnd(activated.currentPeriodEnd, cycle)
          : undefined;
      const merchantSubId =
        merchantId || sub.cashfreeSubscriptionId || activated.id;
      await recordSubscriptionInvoice({
        orgId: sub.orgId,
        subscriptionId: activated.id,
        planKey,
        billingCycle: cycle,
        paymentId: `autopay_${merchantSubId}`,
        deferred,
        trialEndsAt: activated.trialEndsAt,
        periodStart: period?.periodStart,
        periodEnd: period?.periodEnd,
        event: "billing.subscription.webhook_activated",
      });
    }
  } else if (terminal) {
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { status: "canceled" },
    });
  } else if (pastDue) {
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { status: "past_due" },
    });
  }

  const paymentId = payment.payment_id ?? payment.cf_payment_id;
  const amount = Number(payment.payment_amount ?? payment.amount ?? 0);
  const paymentType = String(payment.payment_type ?? "").toUpperCase();
  if (
    eventType === "SUBSCRIPTION_PAYMENT_SUCCESS" &&
    paymentType !== "AUTH" &&
    paymentId &&
    amount > 0
  ) {
    const cycle = sub.billingCycle === "annual" ? "annual" : "monthly";
    const planKey = sub.pendingPlanKey ?? sub.planKey;
    const refreshed = await prisma.subscription.findUnique({
      where: { id: sub.id },
    });
    const period =
      refreshed?.currentPeriodEnd != null
        ? periodFromSubscriptionEnd(refreshed.currentPeriodEnd, cycle)
        : undefined;
    await recordSubscriptionInvoice({
      orgId: sub.orgId,
      subscriptionId: sub.id,
      planKey,
      billingCycle: cycle,
      amountPaise: Math.round(amount * 100),
      paymentId: String(paymentId),
      periodStart: period?.periodStart,
      periodEnd: period?.periodEnd,
      event: String(event.type ?? "SUBSCRIPTION_PAYMENT_SUCCESS"),
    });
  }
  await writeAudit(null, "billing.subscription.webhook", sub.orgId, {
    type: event.type,
    subscriptionId: merchantId || sub.cashfreeSubscriptionId,
    cfSubscriptionId: cfId,
    status,
  });
  return NextResponse.json({ ok: true });
}

function parseReceipt(receipt: string): ParsedReceipt | null {
  const parts = receipt.split("_");
  if (parts.length < 4) return null;

  if (parts[0] === "sub") {
    const parsed = parseSubscriptionOrderId(receipt);
    if (!parsed) return null;
    return {
      kind: "subscription",
      orgId: parsed.orgRef,
      planKey: parsed.planKey,
      billingCycle: parsed.billingCycle,
    };
  }

  if (parts[0] === "fwk") {
    const [, frameworkKey, mode, orgId] = parts;
    if (!orgId || !frameworkKey || (mode !== "trial" && mode !== "buy")) {
      return null;
    }
    return {
      kind: "framework",
      orgId,
      frameworkKey,
      mode,
    };
  }

  return null;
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
