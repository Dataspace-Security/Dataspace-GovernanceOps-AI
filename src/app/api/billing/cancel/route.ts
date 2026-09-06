import { NextResponse } from "next/server";
import { requireRole, ForbiddenError } from "@/lib/session";
import { getOrgPlan } from "@/lib/billing";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { manageCashfreeSubscription } from "@/lib/payments/cashfree-subscription";

/**
 * POST /api/billing/cancel
 *
 * Cancels the org's active subscription immediately.
 * The subscription is set to "canceled" status — access continues until
 * the end of the current billing period (handled by the subscription gate).
 */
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

  const current = await getOrgPlan(user.orgId);
  if (current.key === "free") {
    return NextResponse.json(
      { error: "No active subscription to cancel." },
      { status: 422 },
    );
  }

  const sub = await prisma.subscription.findUnique({
    where: { orgId: user.orgId },
  });

  if (!sub) {
    return NextResponse.json(
      { error: "No subscription found." },
      { status: 404 },
    );
  }

  if (sub.provider === "cashfree" && sub.cashfreeSubscriptionId) {
    try {
      await manageCashfreeSubscription(sub.cashfreeSubscriptionId, "CANCEL");
    } catch (error) {
      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Cashfree cancellation failed",
        },
        { status: 502 },
      );
    }
  }

  await prisma.subscription.update({
    where: { id: sub.id },
    data: { status: "canceled" },
  });

  await writeAudit(user.id, "billing.canceled", user.orgId, {
    planKey: current.key,
    billingCycle: current.billingCycle,
  });

  return NextResponse.json({
    success: true,
    message:
      "Subscription cancelled. Access continues until your billing period ends.",
  });
}
