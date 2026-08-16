import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { activateSubscription } from "@/lib/billing";
import { sendEmail, paymentReceiptEmail } from "@/lib/mail";
import { writeAudit } from "@/lib/audit";
import { getProvider } from "@/lib/payments";

/**
 * Cashfree payment webhook for subscription payments.
 *
 * POST /api/payments/webhook/cashfree
 *
 * Cashfree sends events: payment.captured, payment.failed, etc.
 * The signature is in the Cashfree-Signature header.
 *
 * We verify using HMAC SHA256 of the raw body with CASHFREE_SECRET_KEY.
 */

function verifyCashfreeSignature(
  rawBody: string,
  signature: string,
  timestamp: string,
): boolean {
  const secretKey = process.env.CASHFREE_SECRET_KEY;
  if (!secretKey) return false;

  const expected = crypto
    .createHmac("sha256", secretKey)
    .update(`${timestamp}${rawBody}`)
    .digest("hex");

  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signature, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("x-cashfree-signature") ?? "";
  const timestamp = req.headers.get("x-cashfree-timestamp") ?? "";

  if (!signature || !timestamp) {
    return NextResponse.json({ error: "Missing signature headers" }, { status: 400 });
  }

  if (!verifyCashfreeSignature(raw, signature, timestamp)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: Record<string, unknown>;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }

  const eventType = event.type as string | undefined;
  const data = (event.data ?? event) as Record<string, unknown>;
  const orderId = data.order_id as string | undefined;

  if (!orderId) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  // Only process successful payments.
  if (eventType !== "payment.captured" && eventType !== "order.paid") {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const paymentId = data.payment_id as string | undefined;
  const paymentAmount = Number(data.payment_amount ?? 0);
  const orderMeta = data.order_meta as Record<string, string> | undefined;
  const notes = (orderMeta?.notes as Record<string, string> | undefined) ?? {};

  const planKey = notes.planKey;
  const billingCycle = notes.billingCycle;
  const orgId = notes.orgId;

  if (!orgId || !planKey || !billingCycle) {
    return NextResponse.json({ ok: true, missing: true });
  }

  // Idempotency: skip if already recorded.
  if (paymentId) {
    const seen = await prisma.paymentEvent.findUnique({
      where: { payment_id: paymentId },
    });
    if (seen) {
      return NextResponse.json({ ok: true, idempotent: true });
    }
  }

  // Activate the subscription.
  await activateSubscription(
    orgId,
    planKey as "starter" | "professional" | "enterprise",
    billingCycle as "monthly" | "annual",
  );

  // Audit log.
  await writeAudit(null, "billing.payment.captured", orgId, {
    planKey,
    cycle: billingCycle,
    provider: "cashfree",
    paymentId: paymentId ?? orderId,
    orderId,
    amountPaise: Math.round(paymentAmount * 100),
  });

  // Send receipt email.
  const plan = await prisma.plan.findUnique({
    where: { key: planKey as never },
  });
  const org = await prisma.organization.findUnique({
    where: { id: orgId },
  });
  if (plan && org?.billingEmail) {
    const amountInr = paymentAmount;
    const { subject, html } = paymentReceiptEmail(
      plan.name,
      amountInr,
      orderId,
      billingCycle,
    );
    await sendEmail({ to: org.billingEmail, subject, html }).catch((e) =>
      console.error("[payments/webhook/cashfree] receipt email failed", e),
    );
  }

  // Record for idempotency.
  if (paymentId) {
    await prisma.paymentEvent.create({
      data: {
        order_id: orderId,
        payment_id: paymentId,
        event: eventType,
        amount: Math.round(paymentAmount * 100),
        notes: { planKey, billingCycle } as never,
      },
    });
  }

  return NextResponse.json({ ok: true });
}