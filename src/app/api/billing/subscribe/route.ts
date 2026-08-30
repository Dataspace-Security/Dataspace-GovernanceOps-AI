import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole, ForbiddenError } from "@/lib/session";
import {
  activateSubscription,
  getOrgPlan,
  planChangeBlockedReason,
  resolveOrgBillingPhone,
  planTierRank,
} from "@/lib/billing";
import { writeAudit } from "@/lib/audit";
import {
  getActiveProvider,
  getAvailableProviders,
  getProvider,
} from "@/lib/payments";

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
 * - Downgrades must use /api/billing/change (no payment, scheduled).
 * - Upgrades / new plans charge immediately. For upgrades mid-cycle, we
 *   compute proration: only charge for days remaining in the current cycle.
 * - If Cashfree is enabled and effective price > 0 → create an order.
 * - Otherwise (no keys, or plan is free) → dev-activate immediately.
 */

function computeProratedPrice(args: {
  fullPricePaise: number;
  cycle: "monthly" | "annual";
  currentPeriodEnd: Date | null;
  now?: Date;
}): { amount: number; explanation: string } {
  const { fullPricePaise, cycle, currentPeriodEnd } = args;
  const now = args.now ?? new Date();
  if (!currentPeriodEnd)
    return { amount: fullPricePaise, explanation: "Full cycle" };
  const end = new Date(currentPeriodEnd).getTime();
  if (!Number.isFinite(end) || end <= now.getTime()) {
    return { amount: fullPricePaise, explanation: "Period ended" };
  }
  const periodLengthMs =
    cycle === "annual" ? 365 * 24 * 60 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000;
  const remainingMs = end - now.getTime();
  // floor at 1 day so we never charge nothing or a token amount
  const daysRemaining = Math.max(
    1,
    Math.ceil(remainingMs / (24 * 60 * 60 * 1000)),
  );
  const cycleDays = cycle === "annual" ? 365 : 30;
  const amount = Math.round((fullPricePaise * daysRemaining) / cycleDays);
  return {
    amount: Math.max(1, amount),
    explanation: `Prorated for ${daysRemaining} day${daysRemaining === 1 ? "" : "s"} remaining of ${cycle} cycle`,
  };
}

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

  const existingSub = await prisma.subscription.findUnique({
    where: { orgId: user.orgId },
    include: { plan: true },
  });
  const now = new Date();
  const isTrialing =
    existingSub?.status === "trialing" &&
    !!existingSub.trialEndsAt &&
    existingSub.trialEndsAt.getTime() > now.getTime();
  const currentPlanKey = existingSub?.planKey ?? "free";
  const fromRank = planTierRank(currentPlanKey);
  const toRank = planTierRank(planKey);

  // Lower tiers must use Schedule downgrade (no payment) — including during trial.
  if (existingSub && fromRank > 0 && toRank > 0 && toRank < fromRank) {
    return NextResponse.json(
      {
        error:
          "Downgrades must be scheduled (no payment). Use the schedule downgrade button instead.",
      },
      { status: 422 },
    );
  }

  // Outside trial, block same-plan / invalid changes. During trial, allow
  // purchasing the current trial tier (or upgrading) so it starts after trial.
  if (!isTrialing) {
    const blocked = planChangeBlockedReason(
      currentPlanKey,
      planKey,
      existingSub?.billingCycle,
      billingCycle,
    );
    if (blocked) {
      return NextResponse.json({ error: blocked }, { status: 422 });
    }
  } else if (planKey === "free") {
    return NextResponse.json(
      { error: "Choose a paid plan to purchase." },
      { status: 422 },
    );
  }

  const fullPrice =
    billingCycle === "annual" ? plan.priceAnnual : plan.priceMonthly;

  // Apply proration for mid-cycle upgrades.
  let price = fullPrice;
  let prorationNote: string | null = null;
  if (
    existingSub?.status === "active" &&
    existingSub.currentPeriodEnd &&
    fromRank > 0 &&
    toRank > fromRank
  ) {
    const { amount, explanation } = computeProratedPrice({
      fullPricePaise: fullPrice,
      cycle: billingCycle,
      currentPeriodEnd: existingSub.currentPeriodEnd,
    });
    price = amount;
    prorationNote = explanation;
  }

  // Decide which provider to use: request override > active provider.
  const active = getActiveProvider();
  const providerKey = requestedProvider ?? active;
  const available = getAvailableProviders().find((p) => p.key === providerKey);
  const isAvailable = available?.enabled ?? false;

  // When provider is configured and the plan is paid, create an order.
  if (isAvailable && price > 0) {
    // Cashfree order_id must be unique per request (max 50 chars).
    const uniqueId = Date.now().toString(36).slice(-4);
    const { buildSubscriptionOrderId } =
      await import("@/lib/payments/subscription-order");
    let receipt = buildSubscriptionOrderId({
      planKey,
      billingCycle,
      orgId: user.orgId,
      uniqueId,
    });
    if (receipt.length > 50) {
      // Fallback for unexpectedly long ids — last 8 of org (legacy).
      const shortCycle = billingCycle === "annual" ? "yr" : "mo";
      receipt = `sub_${planKey}_${shortCycle}_${user.orgId.slice(-8)}_${uniqueId}`;
    }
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

  // Dev path: no payment keys → activate immediately without payment
  // (or defer until trial end if still trialing).
  const sub = await activateSubscription(
    user.orgId,
    planKey,
    billingCycle,
    providerKey,
  );
  const deferred = sub.status === "trialing" && sub.pendingPlanKey === planKey;
  await writeAudit(user.id, "billing.dev_activated", user.orgId, {
    planKey,
    billingCycle,
    provider: providerKey,
    deferred,
  });
  return NextResponse.json({
    planKey,
    billingCycle,
    provider: providerKey,
    devActivated: true,
    deferred,
    startsAt: deferred ? (sub.trialEndsAt?.toISOString() ?? null) : null,
  });
}
