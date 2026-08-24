import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { activateSubscription } from "@/lib/billing";
import { grantFrameworkEntitlement } from "@/lib/entitlements";
import {
  sendEmail,
  paymentReceiptEmail,
  paymentReceiptEmailFramework,
} from "@/lib/mail";
import { writeAudit } from "@/lib/audit";
import { buildPaymentEventNotes } from "@/lib/payments/payment-history";

/**
 * Cashfree payment webhook.
 *
 * POST /api/payments/webhook
 *
 * Cashfree sends events: PAYMENT_SUCCESS_WEBHOOK, etc.
 * The signature is in the x-cashfree-signature header.
 *
 * We verify using HMAC SHA256 of the raw body with CASHFREE_WEBHOOK_SECRET.
 *
 * Handles both subscription payments and framework purchases.
 * Idempotent: same payment id firing twice = one write.
 */
export async function POST(req: Request) {
  const raw = await req.text();

  // Verify Cashfree signature
  const sig = req.headers.get("x-cashfree-signature") ?? "";
  const secret = process.env.CASHFREE_WEBHOOK_SECRET ?? "";
  if (!secret || !sig) {
    return NextResponse.json({ error: "Missing signature or secret" }, { status: 400 });
  }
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
    if (ba.length !== bb.length) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    if (!crypto.timingSafeEqual(ba, bb)) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }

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

  // Idempotency: skip if already recorded.
  const seen = await prisma.paymentEvent.findUnique({
    where: { payment_id: String(payment.cf_payment_id) },
  });
  if (seen) return NextResponse.json({ ok: true, idempotent: true });

  const receipt = order.order_note ?? "";
  const kind = receipt.split("_")[0];

  if (event.type === "PAYMENT_SUCCESS_WEBHOOK" && (kind === "sub" || kind === "fwk")) {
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
      await writeAudit(null, "framework.payment.captured", `${orgId}:${frameworkKey}`, {
        mode,
        provider: "cashfree",
        cfOrderId: order.cf_order_id,
        cfPaymentId: payment.cf_payment_id,
      });
    }
  }

  return NextResponse.json({ ok: true });
}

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
