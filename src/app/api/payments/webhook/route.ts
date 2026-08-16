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
      // sub_<planKey>_<cycle>_<ts>
      const [, planKey, cycle] = order.receipt.split("_");
      const orgId = order.notes.orgId;
      if (!orgId || !planKey || !cycle) {
        return NextResponse.json({ ok: true, missing: true });
      }
      await activateSubscription(
        orgId,
        planKey as Parameters<typeof activateSubscription>[1],
        cycle as "monthly" | "annual",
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
    } else if (kind === "fwk") {
      // fwk_<frameworkKey>_<mode>_<ts>
      const [, frameworkKey, mode] = order.receipt.split("_");
      const orgId = order.notes.orgId;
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
      const org = await prisma.organization.findUnique({
        where: { id: orgId },
      });
      await writeAudit(
        null,
        "framework.payment.captured",
        `${orgId}:${frameworkKey}`,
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
    }
  }

  await prisma.paymentEvent.create({
    data: {
      order_id: payment.order_id!,
      payment_id: payment.id!,
      event: event.event ?? "unknown",
      amount: payment.amount ?? 0,
      notes: order.notes as never,
    },
  });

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
    const orgId = await resolveCashfreeOrgId(order.order_id);
    if (!orgId) return NextResponse.json({ ok: true, missing: true });

    if (kind === "sub") {
      const [, planKey, cycle] = receipt.split("_");
      if (!planKey || !cycle) {
        return NextResponse.json({ ok: true, missing: true });
      }
      await activateSubscription(
        orgId,
        planKey as Parameters<typeof activateSubscription>[1],
        cycle as "monthly" | "annual",
      );
      await writeAudit(null, "billing.payment.captured", orgId, {
        planKey,
        cycle,
        provider: "cashfree",
        cfOrderId: order.cf_order_id,
        cfPaymentId: payment.cf_payment_id,
      });
    } else if (kind === "fwk") {
      const [, frameworkKey, mode] = receipt.split("_");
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

  await prisma.paymentEvent.create({
    data: {
      order_id: order.order_id,
      payment_id: String(payment.cf_payment_id),
      event: event.type ?? "unknown",
      amount: Math.round((payment.payment_amount ?? 0) * 100),
      notes: { provider: "cashfree" } as never,
    },
  });

  return NextResponse.json({ ok: true });
}

async function resolveCashfreeOrgId(_orderId: string): Promise<string | null> {
  // Cashfree doesn't echo orgId in webhooks. Production flows persist it in
  // PaymentEvent.notes (set during createOrder). For now we leave a TODO.
  return null;
}

// ── PhonePe handler ─────────────────────────────────────────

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

  // merchantTransactionId pattern: sub_<planKey>_<cycle>_<ts>__<orgId>
  const receipt = event.merchantTransactionId;
  const kind = receipt.split("_")[0];

  if (kind === "sub") {
    const [, planKey, cycle, , orgId] = receipt.split("_");
    if (!orgId || !planKey || !cycle) {
      return NextResponse.json({ ok: true, missing: true });
    }
    await activateSubscription(
      orgId,
      planKey as Parameters<typeof activateSubscription>[1],
      cycle as "monthly" | "annual",
    );
    await writeAudit(null, "billing.payment.captured", orgId, {
      planKey,
      cycle,
      provider: "phonepe",
      merchantTransactionId: event.merchantTransactionId,
      transactionId: event.transactionId,
    });
  } else if (kind === "fwk") {
    const [, frameworkKey, mode, , orgId] = receipt.split("_");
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

  await prisma.paymentEvent.create({
    data: {
      order_id: event.merchantTransactionId,
      payment_id: event.transactionId,
      event: "phonepe.payment.completed",
      amount: event.amount ?? 0,
      notes: { provider: "phonepe" } as never,
    },
  });

  return NextResponse.json({ ok: true });
}
