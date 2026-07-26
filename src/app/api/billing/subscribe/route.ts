import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { paymentsEnabled } from "@/lib/razorpay";
import { createOrder } from "@/lib/razorpay";
import { activateSubscription } from "@/lib/billing";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  planKey: z.enum(["free", "starter", "professional", "enterprise"]),
  billingCycle: z.enum(["monthly", "annual"]).default("monthly"),
});

/**
 * POST /api/billing/subscribe
 *
 * Flow:
 * 1. When payments are enabled + plan price > 0 → create a Razorpay order,
 *    return order id + public key so the client can open Checkout.
 * 2. Otherwise (no keys, or plan is free) → dev-activate immediately.
 */
export async function POST(req: Request) {
  const user = await requireRole("ADMIN");
  if (!user.orgId) {
    return NextResponse.json({ error: "No organisation" }, { status: 400 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { planKey, billingCycle } = parsed.data;

  const plan = await prisma.plan.findUnique({ where: { key: planKey } });
  if (!plan) {
    return NextResponse.json({ error: "Unknown plan" }, { status: 404 });
  }

  const price =
    billingCycle === "annual" ? plan.priceAnnual : plan.priceMonthly;

  // When Razorpay is configured and the plan is paid, create an order for
  // the Checkout widget to consume.
  if (paymentsEnabled && price > 0) {
    const receipt = `sub_${planKey}_${billingCycle}_${Date.now()}`;
    const order = await createOrder({
      amount: price,
      receipt,
      notes: {
        orgId: user.orgId,
        planKey,
        billingCycle,
      },
    });
    await writeAudit(user.id, "billing.order_created", user.orgId, {
      planKey,
      billingCycle,
      orderId: order.id,
    });
    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      key: order.keyId,
      planKey,
      billingCycle,
      devActivated: false,
    });
  }

  // Dev path: no payment keys → activate immediately without payment.
  await activateSubscription(user.orgId, planKey, billingCycle);
  await writeAudit(user.id, "billing.dev_activated", user.orgId, {
    planKey,
    billingCycle,
  });
  return NextResponse.json({ planKey, billingCycle, devActivated: true });
}
