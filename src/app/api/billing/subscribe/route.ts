import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole, ForbiddenError } from "@/lib/session";
import {
  activateSubscription,
  planChangeBlockedReason,
  resolveOrgBillingPhone,
  planTierRank,
} from "@/lib/billing";
import { writeAudit } from "@/lib/audit";
import { getActiveProvider, getAvailableProviders } from "@/lib/payments";
import {
  createCashfreeSubscription,
  manageCashfreeSubscription,
} from "@/lib/payments/cashfree-subscription";

const schema = z.object({
  planKey: z.enum(["free", "starter", "professional", "enterprise"]),
  billingCycle: z.enum(["monthly", "annual"]).default("monthly"),
  provider: z.enum(["cashfree"]).optional(),
  customerPhone: z.string().max(20).optional(),
  /** Replace the payment mandate for the current plan (failed renewal, cycle switch). */
  reauthorize: z.boolean().optional(),
});

/**
 * POST /api/billing/subscribe
 *
 * Flow:
 * - Downgrades must use /api/billing/change (no payment, scheduled).
 * - Upgrades / new plans open a Cashfree PERIODIC subscription (Autopay).
 * - Recurring amount is always the full cycle price (never a prorated figure).
 * - If Cashfree is enabled and price > 0 → create native subscription checkout.
 * - Otherwise (no keys, or plan is free) → dev-activate immediately.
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
    reauthorize = false,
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

  // Sales-led tiers (price 0 but not Free) can never be self-activated.
  if (planKey !== "free" && plan.priceMonthly <= 0 && plan.priceAnnual <= 0) {
    return NextResponse.json(
      { error: "This plan is sales-led. Please contact us to get started." },
      { status: 422 },
    );
  }

  // Moving to Free from a paid plan is a cancellation, not a purchase.
  if (
    planKey === "free" &&
    existingSub &&
    fromRank > 0 &&
    existingSub.status !== "canceled"
  ) {
    return NextResponse.json(
      {
        error:
          "To move to Free, cancel your subscription; access continues until the period ends.",
      },
      { status: 422 },
    );
  }

  // Lower tiers must use Schedule downgrade (no payment) — including during
  // trial. Once the mandate is cancelled the org may buy any tier again.
  const canBuyLower = existingSub?.status === "canceled";
  if (
    existingSub &&
    !canBuyLower &&
    fromRank > 0 &&
    toRank > 0 &&
    toRank < fromRank
  ) {
    return NextResponse.json(
      {
        error:
          "Downgrades must be scheduled (no payment). Use the schedule downgrade button instead.",
      },
      { status: 422 },
    );
  }

  // A new mandate for the same plan is legitimate when the previous one
  // failed, was cancelled, or the billing cycle changes (Autopay amounts are
  // fixed per mandate, so a cycle switch is always a new mandate).
  const needsNewMandate =
    reauthorize ||
    existingSub?.status === "past_due" ||
    existingSub?.status === "canceled" ||
    (planKey === currentPlanKey && existingSub?.billingCycle !== billingCycle);

  // Outside trial, block same-plan / invalid changes. During trial, allow
  // purchasing the current trial tier (or upgrading) so it starts after trial.
  if (!isTrialing && !needsNewMandate) {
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

  // Mid-cycle upgrades used to bake proration into the Cashfree plan_amount,
  // which permanently under-charged renewals. Autopay always uses fullPrice.
  // (One-time proration can be added later as a separate order if needed.)
  const price = fullPrice;

  // Decide which provider to use: request override > active provider.
  const active = getActiveProvider();
  const providerKey = requestedProvider ?? active;
  const available = getAvailableProviders().find((p) => p.key === providerKey);
  const isAvailable = available?.enabled ?? false;

  // Never hand out paid plans without a payment provider in production.
  if (!isAvailable && price > 0 && process.env.NODE_ENV === "production") {
    console.error("[billing/subscribe] payment provider not configured");
    return NextResponse.json(
      {
        error: "Payments are temporarily unavailable. Please try again later.",
      },
      { status: 503 },
    );
  }

  // When Cashfree is configured and the plan is paid, create a native recurring
  // Autopay subscription. Framework/product purchases continue using orders.
  if (isAvailable && price > 0) {
    // Look up billing contact for the subscription customer details.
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

    // Persist phone for future renewals / receipts.
    if (phone) {
      await prisma.organization.update({
        where: { id: user.orgId },
        data: { billingPhone: phone },
      });
    }

    // Ensure a subscription row exists so Cashfree Autopay IDs always persist.
    if (!existingSub) {
      await prisma.subscription.create({
        data: {
          orgId: user.orgId,
          planKey: "free",
          status: "active",
          billingCycle,
          provider: "cashfree",
        },
      });
    }

    // During an active trial, schedule the first Autopay debit for trial end
    // so Cashfree does not charge while free trial access is still running.
    const firstChargeAt =
      isTrialing && existingSub?.trialEndsAt ? existingSub.trialEndsAt : null;

    let subscription;
    try {
      subscription = await createCashfreeSubscription({
        orgId: user.orgId,
        planKey,
        planName: plan.name,
        billingCycle,
        amountPaise: fullPrice,
        firstChargeAt,
        customer: {
          name: userRow?.name ?? org?.name ?? "Customer",
          email: org?.billingEmail ?? userRow?.email ?? "",
          phone: phone ?? "",
        },
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Payment subscription creation failed";
      return NextResponse.json({ error: message }, { status: 502 });
    }

    // An upgrade replaces the mandate: cancel the old Autopay so the org is
    // never debited twice. The current plan stays usable until its period
    // ends; the new plan takes over once the new mandate is authorised.
    const previousMandate = existingSub?.cashfreeSubscriptionId ?? null;
    if (previousMandate && previousMandate !== subscription.subscriptionId) {
      try {
        await manageCashfreeSubscription(previousMandate, "CANCEL");
        await writeAudit(user.id, "billing.mandate.replaced", user.orgId, {
          previous: previousMandate,
          next: subscription.subscriptionId,
        });
      } catch (err) {
        // Already cancelled / never authorised are fine; anything else is
        // logged for reconciliation but must not block the new checkout.
        console.warn("[billing/subscribe] previous mandate cancel failed", {
          previous: previousMandate,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    await prisma.subscription.update({
      where: { orgId: user.orgId },
      data: {
        provider: "cashfree",
        cashfreeSubscriptionId: subscription.subscriptionId,
        cashfreeCfSubscriptionId: subscription.cfSubscriptionId,
        // The purchased plan/cycle live in the mandate id; the org's plan only
        // changes once Cashfree confirms authorisation (return / webhook).
      },
    });

    await writeAudit(user.id, "billing.subscription_created", user.orgId, {
      planKey,
      billingCycle,
      provider: providerKey,
      subscriptionId: subscription.subscriptionId,
      autopay: true,
      amountPaise: fullPrice,
    });

    return NextResponse.json({
      provider: providerKey,
      subscriptionId: subscription.subscriptionId,
      cfSubscriptionId: subscription.cfSubscriptionId,
      subscriptionSessionId: subscription.sessionId,
      subscriptionStatus: subscription.status,
      planKey,
      billingCycle,
      autopay: true,
      amountPaise: fullPrice,
      firstChargeAt: firstChargeAt?.toISOString() ?? null,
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
