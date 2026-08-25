import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole, ForbiddenError } from "@/lib/session";
import {
  activateSubscription,
  getOrgPlan,
  planChangeBlockedReason,
  resolveOrgBillingPhone,
} from "@/lib/billing";
import { writeAudit } from "@/lib/audit";
import { getActiveProvider, getAvailableProviders, getProvider } from "@/lib/payments";

const schema = z.object({
  planKey: z.enum(["free", "starter", "professional", "enterprise"]),
  billingCycle: z.enum(["monthly", "annual"]).default("monthly"),
  provider: z.enum(["cashfree"]).optional(),
  customerPhone: z.string().max(20).optional(),
});

/**
 * POST /api/billing/subscribe
 *
 * Flow:
 * 1. Uses Cashfree payment provider.
 * 2. If Cashfree is enabled and plan price > 0 → create an order via Cashfree.
 * 3. Otherwise (no keys, or plan is free) → dev-activate immediately.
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
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const {
    planKey,
    billingCycle,
    provider: requestedProvider,
    customerPhone,
  } = parsed.data;

  const plan = await prisma.plan.findUnique({ where: { key: planKey } });
  if (!plan) {
    return NextResponse.json({ error: "Unknown plan" }, { status: 404 });
  }

  const currentPlan = await getOrgPlan(user.orgId);
  const blocked = planChangeBlockedReason(
    currentPlan.key,
    planKey,
    currentPlan.billingCycle,
    billingCycle,
  );
  if (blocked) {
    return NextResponse.json({ error: blocked }, { status: 422 });
  }

  const price =
    billingCycle === "annual" ? plan.priceAnnual : plan.priceMonthly;

  // Decide which provider to use: request override > active provider.
  const active = getActiveProvider();
  const providerKey = requestedProvider ?? active;
  const available = getAvailableProviders().find((p) => p.key === providerKey);
  const isAvailable = available?.enabled ?? false;

  // When provider is configured and the plan is paid, create an order.
  if (isAvailable && price > 0) {
    // Cashfree order_id must be unique per request (max 50 chars).
    // Format: sub_<plan>_<cycle>_<orgIdShort>_<unix_seconds>
    const shortCycle = billingCycle === "annual" ? "yr" : "mo";
    const uniqueId = Date.now().toString(36).slice(-4);
    const orgShort = user.orgId.slice(-8);
    const receipt = `sub_${planKey}_${shortCycle}_${orgShort}_${uniqueId}`;
    const adapter = await getProvider(providerKey);

    // Look up billing contact for the order's customer details.
    const org = await prisma.organization.findUnique({
      where: { id: user.orgId },
      select: { billingEmail: true, name: true },
    });
    const userRow = await prisma.user.findUnique({
      where: { id: user.id },
      select: { name: true, email: true },
    });

    const phone = await resolveOrgBillingPhone(user.orgId, customerPhone);
    if (providerKey === "cashfree" && !phone) {
      return NextResponse.json(
        { error: "Please enter your phone number to continue with payment." },
        { status: 422 },
      );
    }

    let order;
    try {
      order = await adapter.createOrder({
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
          phone: phone ?? undefined,
        },
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Payment order creation failed";
      return NextResponse.json({ error: message }, { status: 502 });
    }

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
  await activateSubscription(user.orgId, planKey, billingCycle, providerKey);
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