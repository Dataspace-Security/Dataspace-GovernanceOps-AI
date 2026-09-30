import { NextResponse } from "next/server";
import { requireRole, ForbiddenError } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import {
  periodFromSubscriptionEnd,
  recordSubscriptionInvoice,
} from "@/lib/invoices/record";

/** POST /api/billing/invoices/generate — create invoices for paid subs missing them */
export async function POST() {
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

  // Only subscriptions backed by a real Cashfree mandate can be backfilled —
  // an invoice must always correspond to an actual payment arrangement.
  const subscriptions = await prisma.subscription.findMany({
    where: {
      orgId: user.orgId,
      status: { in: ["active", "trialing"] },
      planKey: { not: "free" },
      cashfreeSubscriptionId: { not: null },
    },
    include: { plan: true },
  });

  let generated = 0;

  for (const sub of subscriptions) {
    if (!sub.currentPeriodEnd && sub.status !== "trialing") continue;

    const cycle = sub.billingCycle === "annual" ? "annual" : "monthly";
    const deferred =
      sub.status === "trialing" &&
      !!sub.pendingPlanKey &&
      sub.pendingPlanKey !== "free";
    const planKey = deferred
      ? (sub.pendingPlanKey as typeof sub.planKey)
      : sub.planKey;
    if (!planKey || planKey === "free") continue;

    const period =
      !deferred && sub.currentPeriodEnd
        ? periodFromSubscriptionEnd(sub.currentPeriodEnd, cycle)
        : undefined;

    const paymentRef =
      sub.cashfreeSubscriptionId != null
        ? `autopay_${sub.cashfreeSubscriptionId}`
        : `backfill_${sub.id}`;

    // Skip if an invoice already covers this period for this subscription.
    if (period) {
      const existing = await prisma.invoice.findFirst({
        where: {
          subscriptionId: sub.id,
          periodStart: period.periodStart,
          periodEnd: period.periodEnd,
        },
      });
      if (existing) continue;
    } else {
      const existing = await prisma.invoice.findFirst({
        where: {
          orgId: user.orgId,
          subscriptionId: sub.id,
          planKey,
        },
      });
      if (existing) continue;
    }

    const created = await recordSubscriptionInvoice({
      orgId: user.orgId,
      subscriptionId: sub.id,
      planKey,
      billingCycle: cycle,
      amountPaise:
        cycle === "annual"
          ? (sub.plan?.priceAnnual ?? 0)
          : (sub.plan?.priceMonthly ?? 0),
      paymentId: paymentRef,
      deferred,
      trialEndsAt: sub.trialEndsAt,
      periodStart: period?.periodStart,
      periodEnd: period?.periodEnd,
      event: "billing.invoices_generated",
    });
    if (created) generated++;
  }

  await writeAudit(user.id, "billing.invoices_generated", user.orgId, {
    count: generated,
  });

  return NextResponse.json({ generated });
}
