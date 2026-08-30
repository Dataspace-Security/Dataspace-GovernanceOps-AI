import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole, ForbiddenError } from "@/lib/session";
import { activateSubscription } from "@/lib/billing";
import { writeAudit } from "@/lib/audit";
import { fetchCashfreeOrder } from "@/lib/payments/cashfree";
import { buildPaymentEventNotes } from "@/lib/payments/payment-history";
import {
  orderBelongsToOrg,
  parseSubscriptionOrderId,
} from "@/lib/payments/subscription-order";

const schema = z.object({
  orderId: z.string().min(3).max(80),
});

const PAID_ORDER_STATUSES = new Set(["PAID", "SUCCESS", "SUCCESSFUL"]);

/**
 * POST /api/billing/confirm-payment
 *
 * After Cashfree return-URL redirect, verify the order with Cashfree and
 * activate the subscription. Needed because webhooks often never reach local
 * (or mis-parse short org ids in older receipts).
 */
export async function POST(req: Request) {
  let user;
  try {
    user = await requireRole("ADMIN");
  } catch (e) {
    if (e instanceof ForbiddenError) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    throw e;
  }
  if (!user.orgId) {
    return NextResponse.json({ error: "No organisation" }, { status: 400 });
  }

  const parsedBody = schema.safeParse(await req.json().catch(() => null));
  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { orderId } = parsedBody.data;

  const parsed = parseSubscriptionOrderId(orderId);
  if (!parsed) {
    return NextResponse.json(
      { error: "Unrecognized subscription order" },
      { status: 422 },
    );
  }
  if (!orderBelongsToOrg(parsed.orgRef, user.orgId)) {
    return NextResponse.json(
      { error: "Order does not belong to this organisation" },
      { status: 403 },
    );
  }

  let order;
  try {
    order = await fetchCashfreeOrder(orderId);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Could not verify payment with Cashfree";
    return NextResponse.json({ error: message }, { status: 502 });
  }

  if (
    order.customerId &&
    order.customerId !== user.orgId &&
    !user.orgId.endsWith(order.customerId)
  ) {
    return NextResponse.json(
      { error: "Order customer mismatch" },
      { status: 403 },
    );
  }

  if (!PAID_ORDER_STATUSES.has(order.orderStatus)) {
    return NextResponse.json({
      ok: false,
      pending: true,
      orderStatus: order.orderStatus,
      message: "Payment not confirmed yet",
    });
  }

  const sub = await activateSubscription(
    user.orgId,
    parsed.planKey,
    parsed.billingCycle,
    "cashfree",
  );

  const deferred =
    sub.status === "trialing" &&
    !!sub.pendingPlanKey &&
    sub.pendingPlanKey === parsed.planKey;

  const paymentId = order.paymentId ?? `confirm_${orderId}`;
  const amountPaise = Math.round(order.orderAmount * 100);
  const periodStart =
    deferred && sub.trialEndsAt ? new Date(sub.trialEndsAt) : new Date();
  const periodEnd = new Date(periodStart);
  if (parsed.billingCycle === "annual") {
    periodEnd.setFullYear(periodEnd.getFullYear() + 1);
  } else {
    periodEnd.setMonth(periodEnd.getMonth() + 1);
  }

  try {
    await prisma.paymentEvent.upsert({
      where: { payment_id: paymentId },
      create: {
        orgId: user.orgId,
        order_id: orderId,
        payment_id: paymentId,
        event: deferred
          ? "billing.confirm_payment_deferred"
          : "billing.confirm_payment",
        amount: amountPaise,
        notes: buildPaymentEventNotes({
          provider: "cashfree",
          planKey: parsed.planKey,
          billingCycle: parsed.billingCycle,
          periodStart: periodStart.toISOString(),
          periodEnd: periodEnd.toISOString(),
        }),
      },
      update: {
        event: deferred
          ? "billing.confirm_payment_deferred"
          : "billing.confirm_payment",
        amount: amountPaise,
      },
    });
  } catch (err) {
    console.error("[billing/confirm-payment] paymentEvent upsert failed", err);
  }

  if (order.cfOrderId) {
    try {
      await prisma.invoice.upsert({
        where: { cashfreeOrderId: order.cfOrderId },
        create: {
          orgId: user.orgId,
          subscriptionId: sub.id,
          planKey: parsed.planKey,
          billingCycle: parsed.billingCycle,
          status: "paid",
          amountPaise,
          currency: "INR",
          periodStart,
          periodEnd,
          paidAt: new Date(),
          cashfreeOrderId: order.cfOrderId,
          cashfreePaymentId: paymentId,
        },
        update: {
          status: "paid",
          paidAt: new Date(),
          subscriptionId: sub.id,
          periodStart,
          periodEnd,
        },
      });
    } catch (err) {
      console.error("[billing/confirm-payment] invoice upsert failed", err);
    }
  }

  await writeAudit(user.id, "billing.payment.confirmed", user.orgId, {
    planKey: parsed.planKey,
    billingCycle: parsed.billingCycle,
    orderId,
    cfOrderId: order.cfOrderId,
    deferred,
    startsAt: deferred ? (sub.trialEndsAt?.toISOString() ?? null) : null,
  });

  return NextResponse.json({
    ok: true,
    planKey: parsed.planKey,
    billingCycle: parsed.billingCycle,
    status: deferred ? "trialing" : "active",
    deferred,
    startsAt: deferred ? (sub.trialEndsAt?.toISOString() ?? null) : null,
  });
}
