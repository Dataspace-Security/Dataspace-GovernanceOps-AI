import { NextResponse } from "next/server";
import { requireRole, ForbiddenError } from "@/lib/session";
import { activateSubscription } from "@/lib/billing";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { manageCashfreeSubscription } from "@/lib/payments/cashfree-subscription";

/**
 * POST /api/billing/resume
 *
 * Resumes a previously-canceled subscription back to active status.
 * The billing cycle and plan remain the same — only the status flips
 * back to "active" and currentPeriodEnd is extended by one period.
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

  const sub = await prisma.subscription.findUnique({
    where: { orgId: user.orgId },
  });
  if (!sub) {
    return NextResponse.json(
      { error: "No subscription found." },
      { status: 404 },
    );
  }

  if (sub.status !== "canceled") {
    return NextResponse.json(
      { error: "Subscription is not canceled." },
      { status: 422 },
    );
  }

  if (sub.provider === "cashfree" && sub.cashfreeSubscriptionId) {
    try {
      await manageCashfreeSubscription(sub.cashfreeSubscriptionId, "ACTIVATE");
    } catch (error) {
      return NextResponse.json(
        {
          error:
            error instanceof Error ? error.message : "Cashfree resume failed",
        },
        { status: 502 },
      );
    }
  }

  const cycle = sub.billingCycle === "annual" ? "annual" : "monthly";

  await activateSubscription(user.orgId, sub.planKey, cycle, "cashfree");

  await writeAudit(user.id, "billing.resumed", user.orgId, {
    planKey: sub.planKey,
    billingCycle: cycle,
  });

  return NextResponse.json({
    success: true,
    message: "Subscription resumed. Your plan is now active.",
  });
}
