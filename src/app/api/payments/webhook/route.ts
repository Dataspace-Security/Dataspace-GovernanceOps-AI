import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { verifyWebhookSignature, getRazorpay } from "@/lib/razorpay";
import { activateSubscription } from "@/lib/billing";
import { grantFrameworkEntitlement } from "@/lib/entitlements";
import {
  sendEmail,
  paymentReceiptEmail,
  paymentReceiptEmailFramework,
} from "@/lib/mail";
import { writeAudit } from "@/lib/audit";
import { getActiveProvider } from "@/lib/payments";
import { buildPaymentEventNotes } from "@/lib/payments/payment-history";

/**
 * Multi-provider payment webhook.
 *
 * Detects provider from request headers:
 *   Razorpay  → x-razorpay-signature
 *   Cashfree  → x-cashfree-signature
 *   PhonePe   → x-verify
 *
 * Falls back to the PAYMENT_PROVIDER env var when no header is present.
 *
 * Idempotent: same payment id firing twice = one write.
 */
export async function POST(req: Request) {
  const raw = await req.text();

  const provider =
    detectProvider(req.headers) ?? getActiveProvider();

  if (!verifyForProvider(provider, raw, req.headers)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (provider === "cashfree") {
    return handleCashfreeWebhook(raw);
  }
  if (provider === "phonepe") {
    return handlePhonePeWebhook(raw);
  }
  return handleRazorpayWebhook(raw);
}

// ── Provider detection ──────────────────────────────────────

function detectProvider(
  headers: Headers,
): "razorpay" | "cashfree" | "phonepe" | null {
  if (headers.get("x-razorpay-signature")) return "razorpay";
  if (headers.get("x-cashfree-signature")) return "cashfree";
  if (headers.get("x-verify")) return "phonepe";
  return null;
}

function verifyForProvider(
  provider: "razorpay" | "cashfree" | "phonepe",
  raw: string,
  headers: Headers,
): boolean {
  if (provider === "razorpay") {
    const sig = headers.get("x-razorpay-signature") ?? "";
    return verifyWebhookSignature(raw, sig);
  }
  if (provider === "cashfree") {
    return verifyCashfreeSignature(raw, headers);
  }
  return verifyPhonePeSignature(raw, headers);
}

function verifyCashfreeSignature(raw: string, headers: Headers): boolean {
  const sig = headers.get("x-cashfree-signature") ?? "";
  const secret = process.env.CASHFREE_WEBHOOK_SECRET ?? "";
  if (!secret) return false;
  try {
    const payload = JSON.parse(raw);
    const timestamp = payload.timestamp ?? "";
    const data = `${timestamp}${payload.data ?? raw}`;
    const expected = crypto
      .createHmac("sha256", secret)
      .update(data)
      .digest("base64");
    const ba = Buffer.from(expected);
    const bb = Buffer.from(sig);
    if (ba.length !== bb.length) return false;
    return crypto.timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

function verifyPhonePeSignature(raw: string, headers: Headers): boolean {
  const verify = headers.get("x-verify") ?? "";
  const password = process.env.PHONEPE_CLIENT_SECRET ?? "";
  if (!password || !verify) return false;
  try {
    // PhonePe sends "sha256=<base64>".
    const token = verify.includes("###") ? verify.split("###")[1] : verify;
    const expected = crypto
      .createHash("sha256")
      .update(raw + password)
      .digest("base64");
    const ba = Buffer.from(expected);
    const bb = Buffer.from(token);
    if (ba.length !== bb.length) return false;
    return crypto.timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

// ── Razorpay handler (legacy, unchanged logic) ──────────────

async function handleRazorpayWebhook(raw: string) {
  let event: {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          amount?: number;
          currency?: string;
          status?: string;
          notes?: Record<string, string>;
        };
      };
    };
  };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }

  const payment = event.payload?.payment?.entity;
  if (!payment?.order_id) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const rzp = getRazorpay();
  if (!rzp) {
    return NextResponse.json({ ok: true, ignored: true });
  }
  let order: { receipt: string; notes: Record<string, string> };
  try {
    const fetched = await rzp.orders.fetch(payment.order_id);
    order = {
      receipt: fetched.receipt ?? "",
      notes: (fetched.notes ?? {}) as Record<string, string>,
    };
  } catch {
    return NextResponse.json({ ok: true, unknown: true });
  }

  const seen = await prisma.paymentEvent.findUnique({
    where: { payment_id: payment.id! },
  });
  if (seen) {
    return NextResponse.json({ ok: true, idempotent: true });
  }

  const kind = order.receipt.split("_")[0];

  if (event.event === "payment.captured" || event.event === "order.paid") {
    if (kind === "sub") {
      // New format: sub_<planKey>_<cycle>_<timestamp>_<orgId>
      // Legacy format: sub_<planKey>_<cycle>_<ts> (orgId from notes)
      const parts = order.receipt.split("_");
      const planKey = parts[1];
      const cycle = parts[2];
      const orgId = parts[4] ?? (order.notes as Record<string, string> | undefined)?.orgId;
      if (!orgId || !planKey || !cycle) {
        return NextResponse.json({ ok: true, missing: true });
      }
      await activateSubscription(
        orgId,
        planKey as Parameters<typeof activateSubscription>[1],
        cycle as "monthly" | "annual",
        "razorpay",
      );
      const plan = await prisma.plan.findUnique({
        where: { key: planKey as never },
      });
      const org = await prisma.organization.findUnique({
        where: { id: orgId },
      });
      await writeAudit(null, "billing.payment.captured", orgId, {
        planKey,
        cycle,
        paymentId: payment.id,
        orderId: payment.order_id,
        amountPaise: payment.amount,
      });
      if (plan && org?.billingEmail) {
        const amountInr = (payment.amount ?? 0) / 100;
        const { subject, html } = paymentReceiptEmail(
          plan.name,
          amountInr,
          payment.order_id ?? "",
          cycle,
        );
        await sendEmail({ to: org.billingEmail, subject, html }).catch((e) =>
          console.error("[payments/webhook] receipt email failed", e),
        );
      }

      // Persist rich payment history.
      const periodStart = new Date();
      const periodEnd = new Date();
      if (cycle === "annual") periodEnd.setFullYear(periodEnd.getFullYear() + 1);
      else periodEnd.setMonth(periodEnd.getMonth() + 1);

      await prisma.paymentEvent.create({
        data: {
          order_id: payment.order_id!,
          payment_id: payment.id!,
          event: event.event ?? "unknown",
          amount: payment.amount ?? 0,
          notes: buildPaymentEventNotes({
            ...(order.notes as Record<string, unknown>),
            orgId,
            provider: "razorpay",
            planKey,
            billingCycle: cycle,
            periodStart: periodStart.toISOString(),
            periodEnd: periodEnd.toISOString(),
          }) as never,
        },
      });
    } else if (kind === "fwk") {
      const [, frameworkKey, mode, , fwkOrgId] = order.receipt.split("_");
      if (!fwkOrgId || !frameworkKey || !mode) {
        return NextResponse.json({ ok: true, missing: true });
      }
      const now = Date.now();
      const DAY_MS = 24 * 60 * 60 * 1000;
      const expiresAt =
        mode === "trial"
          ? new Date(now + 14 * DAY_MS)
          : new Date(now + 365 * DAY_MS);
      await grantFrameworkEntitlement(
        fwkOrgId,
        frameworkKey,
        mode === "trial" ? "trial" : "purchase",
        expiresAt,
        mode === "trial" ? "trialing" : "active",
      );
      const org = await prisma.organization.findUnique({
        where: { id: fwkOrgId },
      });
      await writeAudit(
        null,
        "framework.payment.captured",
        `${fwkOrgId}:${frameworkKey}`,
        {
          mode,
          paymentId: payment.id,
          orderId: payment.order_id,
          amountPaise: payment.amount,
        },
      );
      if (org?.billingEmail) {
        const amountInr = (payment.amount ?? 0) / 100;
        const { subject, html } = paymentReceiptEmailFramework(
          frameworkKey,
          amountInr,
          payment.order_id ?? "",
        );
        await sendEmail({ to: org.billingEmail, subject, html }).catch((e) =>
          console.error("[payments/webhook] framework receipt failed", e),
        );
      }

      // Persist framework purchase payment event.
      await prisma.paymentEvent.create({
        data: {
          order_id: payment.order_id!,
          payment_id: payment.id!,
          event: event.event ?? "unknown",
          amount: payment.amount ?? 0,
          notes: buildPaymentEventNotes({
            ...(order.notes as Record<string, unknown>),
            orgId: fwkOrgId,
            provider: "razorpay",
            planKey: frameworkKey,
          }) as never,
        },
      });
    }
  } else {
    // Non-captured events: record generically.
    await prisma.paymentEvent.create({
      data: {
        order_id: payment.order_id!,
        payment_id: payment.id!,
        event: event.event ?? "unknown",
        amount: payment.amount ?? 0,
        notes: order.notes as never,
      },
    });
  }

  return NextResponse.json({ ok: true });
}

// ── Cashfree handler ────────────────────────────────────────

type CashfreeEvent = {
  type?: string;
  data?: {
    order?: {
      order_id?: string;
      order_amount?: number;
      order_note?: string;
      cf_order_id?: number;
    };
    payment?: {
      cf_payment_id?: number;
      payment_status?: string;
      payment_amount?: number;
    };
  };
};

async function handleCashfreeWebhook(raw: string) {
  let event: CashfreeEvent;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }

  const order = event.data?.order;
  const payment = event.data?.payment;
  if (!order?.order_id || !payment?.cf_payment_id) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const seen = await prisma.paymentEvent.findUnique({
    where: { payment_id: String(payment.cf_payment_id) },
  });
  if (seen) return NextResponse.json({ ok: true, idempotent: true });

  const receipt = order.order_note ?? "";
  const kind = receipt.split("_")[0];

  if (
    event.type === "PAYMENT_SUCCESS_WEBHOOK" &&
    (kind === "sub" || kind === "fwk")
  ) {
    // receipt: sub_<planKey>_<cycle>_<timestamp>_<orgId>
    const parts = receipt.split("_");
    const orgId = parts[4] ?? null;
    if (!orgId) return NextResponse.json({ ok: true, missing: true });

    if (kind === "sub") {
      const [, planKey, cycle] = parts;
      if (!planKey || !cycle) {
        return NextResponse.json({ ok: true, missing: true });
      }
      await activateSubscription(
        orgId,
        planKey as Parameters<typeof activateSubscription>[1],
        cycle as "monthly" | "annual",
        "cashfree",
      );
      const plan = await prisma.plan.findUnique({
        where: { key: planKey as never },
      });
      const org = await prisma.organization.findUnique({
        where: { id: orgId },
      });
      await writeAudit(null, "billing.payment.captured", orgId, {
        planKey,
        cycle,
        provider: "cashfree",
        cfOrderId: order.cf_order_id,
        cfPaymentId: payment.cf_payment_id,
      });
      if (plan && org?.billingEmail) {
        const amountInr = (payment.payment_amount ?? 0) / 100;
        const { subject, html } = paymentReceiptEmail(
          plan.name,
          amountInr,
          order.order_id ?? "",
          cycle,
        );
        await sendEmail({ to: org.billingEmail, subject, html }).catch((e) =>
          console.error("[payments/webhook] cashfree receipt failed", e),
        );
      }

      // Persist rich payment history.
      const periodStart = new Date();
      const periodEnd = new Date();
      if (cycle === "annual") periodEnd.setFullYear(periodEnd.getFullYear() + 1);
      else periodEnd.setMonth(periodEnd.getMonth() + 1);

      await prisma.paymentEvent.create({
        data: {
          order_id: order.order_id,
          payment_id: String(payment.cf_payment_id),
          event: event.type ?? "unknown",
          amount: Math.round((payment.payment_amount ?? 0) * 100),
          notes: buildPaymentEventNotes({
            orgId,
            provider: "cashfree",
            planKey,
            billingCycle: cycle,
            periodStart: periodStart.toISOString(),
            periodEnd: periodEnd.toISOString(),
          }) as never,
        },
      });
    } else if (kind === "fwk") {
      const [, frameworkKey, mode] = parts;
      if (!frameworkKey || !mode) {
        return NextResponse.json({ ok: true, missing: true });
      }
      const now = Date.now();
      const DAY_MS = 24 * 60 * 60 * 1000;
      const expiresAt =
        mode === "trial"
          ? new Date(now + 14 * DAY_MS)
          : new Date(now + 365 * DAY_MS);
      await grantFrameworkEntitlement(
        orgId,
        frameworkKey,
        mode === "trial" ? "trial" : "purchase",
        expiresAt,
        mode === "trial" ? "trialing" : "active",
      );
      await writeAudit(
        null,
        "framework.payment.captured",
        `${orgId}:${frameworkKey}`,
        {
          mode,
          provider: "cashfree",
          cfOrderId: order.cf_order_id,
          cfPaymentId: payment.cf_payment_id,
        },
      );
    }
  }

  return NextResponse.json({ ok: true });
}

// PhonePe handler ─────────────────────────────────────────

type PhonePeEnvelope = { response?: string };
type PhonePeEvent = {
  merchantId?: string;
  merchantTransactionId?: string;
  transactionId?: string;
  amount?: number;
  state?: string;
  responseCode?: string;
  paymentInstrument?: { type?: string };
};

async function handlePhonePeWebhook(raw: string) {
  let envelope: PhonePeEnvelope;
  try {
    envelope = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }

  let event: PhonePeEvent;
  try {
    const decoded = Buffer.from(envelope.response ?? "", "base64").toString(
      "utf-8",
    );
    event = JSON.parse(decoded);
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }

  if (!event.merchantTransactionId || !event.transactionId) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const seen = await prisma.paymentEvent.findUnique({
    where: { payment_id: event.transactionId },
  });
  if (seen) return NextResponse.json({ ok: true, idempotent: true });

  if (event.state !== "COMPLETED") {
    return NextResponse.json({ ok: true, ignored: true });
  }

  // merchantTransactionId pattern: sub_<planKey>_<cycle>_<timestamp>_<orgId>
  const receipt = event.merchantTransactionId;
  const parts = receipt.split("_");
  const kind = parts[0];

  if (kind === "sub") {
    const [, planKey, cycle, , orgId] = parts;
    if (!orgId || !planKey || !cycle) {
      return NextResponse.json({ ok: true, missing: true });
    }
    await activateSubscription(
      orgId,
      planKey as Parameters<typeof activateSubscription>[1],
      cycle as "monthly" | "annual",
      "phonepe",
    );
    const plan = await prisma.plan.findUnique({
      where: { key: planKey as never },
    });
    const org = await prisma.organization.findUnique({
      where: { id: orgId },
    });
    await writeAudit(null, "billing.payment.captured", orgId, {
      planKey,
      cycle,
      provider: "phonepe",
      merchantTransactionId: event.merchantTransactionId,
      transactionId: event.transactionId,
    });
    if (plan && org?.billingEmail) {
      const amountInr = (event.amount ?? 0) / 100;
      const { subject, html } = paymentReceiptEmail(
        plan.name,
        amountInr,
        event.transactionId ?? "",
        cycle,
      );
      await sendEmail({ to: org.billingEmail, subject, html }).catch((e) =>
        console.error("[payments/webhook] phonepe receipt failed", e),
      );
    }

    // Persist rich payment history.
    const periodStart = new Date();
    const periodEnd = new Date();
    if (cycle === "annual") periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    else periodEnd.setMonth(periodEnd.getMonth() + 1);

    await prisma.paymentEvent.create({
      data: {
        order_id: event.merchantTransactionId,
        payment_id: event.transactionId,
        event: "phonepe.payment.completed",
        amount: event.amount ?? 0,
        notes: buildPaymentEventNotes({
          orgId,
          provider: "phonepe",
          planKey,
          billingCycle: cycle,
          periodStart: periodStart.toISOString(),
          periodEnd: periodEnd.toISOString(),
          method:
            (event.paymentInstrument as Record<string, string> | undefined)
              ?.type ?? undefined,
        }) as never,
      },
    });
  } else if (kind === "fwk") {
    const [, frameworkKey, mode, , orgId] = parts;
    if (!orgId || !frameworkKey || !mode) {
      return NextResponse.json({ ok: true, missing: true });
    }
    const now = Date.now();
    const DAY_MS = 24 * 60 * 60 * 1000;
    const expiresAt =
      mode === "trial"
        ? new Date(now + 14 * DAY_MS)
        : new Date(now + 365 * DAY_MS);
    await grantFrameworkEntitlement(
      orgId,
      frameworkKey,
      mode === "trial" ? "trial" : "purchase",
      expiresAt,
      mode === "trial" ? "trialing" : "active",
    );
    await writeAudit(
      null,
      "framework.payment.captured",
      `${orgId}:${frameworkKey}`,
      {
        mode,
        provider: "phonepe",
        merchantTransactionId: event.merchantTransactionId,
        transactionId: event.transactionId,
      },
    );
  }

  return NextResponse.json({ ok: true });
}
