import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { activateSubscription } from "@/lib/billing";
import { writeAudit } from "@/lib/audit";
import {
  getActiveProvider,
  getAvailableProviders,
  getProvider,
  type PaymentProviderKey,
} from "@/lib/payments";

const schema = z.object({
  planKey: z.enum(["starter", "professional", "enterprise"]),
  billingCycle: z.enum(["monthly", "annual"]).default("monthly"),
  provider: z.enum(["razorpay", "cashfree", "phonepe"]).optional(),
});

/**
 * POST /api/billing/subscribe
 *
 * Flow:
 * 1. Pick a payment provider (request body > env var default > razorpay).
 * 2. If the provider is enabled and plan price > 0 → create an order via
 *    the provider adapter, return order data + provider key so the client
 *    can open the matching checkout.
 * 3. Otherwise (no keys, or plan is free) → dev-activate immediately.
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
  const { planKey, billingCycle, provider: requestedProvider } = parsed.data;

  const plan = await prisma.plan.findUnique({ where: { key: planKey } });
  if (!plan) {
    return NextResponse.json({ error: "Unknown plan" }, { status: 404 });
  }

  const price =
    billingCycle === "annual" ? plan.priceAnnual : plan.priceMonthly;

  // Decide which provider to use: request override > active provider.
  const active = getActiveProvider();
  const providerKey: PaymentProviderKey =
    (requestedProvider as PaymentProviderKey | undefined) ?? active;
  const available = getAvailableProviders().find((p) => p.key === providerKey);
  const isAvailable = available?.enabled ?? false;

  // When provider is configured and the plan is paid, create an order.
  if (isAvailable && price > 0) {
    const receipt = `sub_${planKey}_${billingCycle}_${Date.now()}`;
    const adapter = await getProvider(providerKey);
    if (!adapter) {
      return NextResponse.json(
        { error: `Payment provider "${providerKey}" adapter not available` },
        { status: 500 },
      );
    }

    // Look up billing contact for the order's customer details.
    const org = await prisma.organization.findUnique({
      where: { id: user.orgId },
      select: { billingEmail: true, name: true },
    });
    const userRow = await prisma.user.findUnique({
      where: { id: user.id },
      select: { name: true, email: true },
    });

    const order = await adapter.createOrder({
      amount: price,
      receipt,
      notes: {
        orgId: user.orgId,
        planKey,
        billingCycle,
      },
      customer: {
        id: user.orgId,
        name: userRow?.name ?? org?.name ?? "Customer",
        email: org?.billingEmail ?? userRow?.email ?? "",
      },
    });

    await writeAudit(user.id, "billing.order_created", user.orgId, {
      planKey,
      billingCycle,
      provider: providerKey,
      orderId: order.orderId,
    });

    return NextResponse.json({
      orderId: order.orderId,
      amount: order.amount,
      currency: order.currency,
      provider: providerKey,
      checkoutData: order.checkoutData,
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
    provider: providerKey,
  });
  return NextResponse.json({
    planKey,
    billingCycle,
    provider: providerKey,
    devActivated: true,
  });
}