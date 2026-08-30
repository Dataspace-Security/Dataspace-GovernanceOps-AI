import { NextResponse } from "next/server";
import { requireRole, ForbiddenError } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";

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

  const subscriptions = await prisma.subscription.findMany({
    where: {
      orgId: user.orgId,
      status: { in: ["active", "trialing"] },
    },
    include: { plan: true },
  });

  let generated = 0;

  for (const sub of subscriptions) {
    if (!sub.currentPeriodEnd) continue;

    const periodEnd = sub.currentPeriodEnd;
    const periodStart = new Date(periodEnd);
    // Start of the current period = periodEnd minus one billing cycle.
    if (sub.billingCycle === "annual") {
      periodStart.setFullYear(periodStart.getFullYear() - 1);
    } else {
      periodStart.setMonth(periodStart.getMonth() - 1);
    }

    // Skip if an invoice already covers this period for this subscription.
    const existing = await prisma.invoice.findFirst({
      where: {
        subscriptionId: sub.id,
        periodStart: { lte: periodStart },
        periodEnd: { gte: periodEnd },
      },
    });
    if (existing) continue;

    // Find the latest payment event for this org as a payment reference.
    const latestPayment = await prisma.paymentEvent.findFirst({
      where: { notes: { path: ["orgId"], equals: user.orgId } },
      orderBy: { createdAt: "desc" },
    });

    await prisma.invoice.create({
      data: {
        orgId: user.orgId,
        subscriptionId: sub.id,
        planKey: sub.planKey,
        billingCycle: sub.billingCycle,
        status: "paid",
        amountPaise:
          sub.billingCycle === "annual"
            ? (sub.plan?.priceAnnual ?? 0)
            : (sub.plan?.priceMonthly ?? 0),
        currency: "INR",
        periodStart,
        periodEnd,
        paidAt: new Date(),
        cashfreePaymentId: latestPayment?.payment_id ?? undefined,
      },
    });

    generated++;
  }

  await writeAudit(user.id, "billing.invoices_generated", user.orgId, {
    count: generated,
  });

  return NextResponse.json({ generated });
}
