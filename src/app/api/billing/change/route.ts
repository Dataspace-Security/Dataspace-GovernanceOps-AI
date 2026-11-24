import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, ForbiddenError } from "@/lib/session";
import { classifyPlanChange, planChangeBlockedReason } from "@/lib/billing";
import { writeAudit } from "@/lib/audit";
import { manageCashfreeSubscription } from "@/lib/payments/cashfree-subscription";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  planKey: z.enum(["free", "starter", "professional", "enterprise"]),
});

/**
 * POST /api/billing/change
 *
 * Behavior:
 * - Upgrades: rejected — must go through /api/billing/subscribe (payment required).
 * - Downgrades: SCHEDULED — no charge. The plan changes at currentPeriodEnd.
 *   The user keeps the current paid features until that date.
 * - Cancelling a scheduled downgrade (same plan): clears pendingPlanKey.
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

  const current = await prisma.subscription.findUnique({
    where: { orgId: user.orgId },
    include: { plan: true },
  });
  if (!current) {
    return NextResponse.json({ error: "No subscription" }, { status: 400 });
  }

  const now = new Date();
  const isTrialing =
    current.status === "trialing" &&
    !!current.trialEndsAt &&
    current.trialEndsAt.getTime() > now.getTime();

  // API-01: during a trial the org has no paid plan and no Autopay mandate.
  // Scheduling a "downgrade" would write pendingPlanKey with no mandate, and
  // at trial end the org would be granted a paid plan for free, forever.
  // Downgrades are only meaningful once a paid period is running; reject
  // them while the trial is active.
  if (
    isTrialing &&
    classifyPlanChange(current.planKey, parsed.data.planKey) === "downgrade"
  ) {
    return NextResponse.json(
      {
        error:
          "Downgrades take effect at your next billing period. You are in a free trial, so there is no paid plan to schedule a downgrade from. Purchase a plan or let the trial end first.",
      },
      { status: 422 },
    );
  }

  const currentPlanKey = current.planKey;
  const blocked = planChangeBlockedReason(
    currentPlanKey,
    parsed.data.planKey,
    current.billingCycle,
  );
  if (blocked) {
    return NextResponse.json({ error: blocked }, { status: 422 });
  }

  const changeKind = classifyPlanChange(currentPlanKey, parsed.data.planKey);
  if (changeKind === "upgrade") {
    return NextResponse.json(
      {
        error:
          "Upgrades require payment. Use the plan selection above to complete checkout.",
      },
      { status: 422 },
    );
  }

  // Same plan: clear a scheduled downgrade (keep a deferred purchase intact).
  if (currentPlanKey === parsed.data.planKey) {
    const pendingIsLower =
      current.pendingPlanKey &&
      classifyPlanChange(currentPlanKey, current.pendingPlanKey) ===
        "downgrade";
    if (pendingIsLower) {
      await prisma.subscription.update({
        where: { id: current.id },
        data: { pendingPlanKey: null },
      });
    }
    return NextResponse.json({
      scheduled: false,
      planKey: currentPlanKey,
      message: "Plan unchanged.",
    });
  }

  // Downgrade: schedule for trial end (while trialing) or period end (paid).
  const effectiveAt = isTrialing
    ? current.trialEndsAt
    : current.currentPeriodEnd;

  // A Cashfree Autopay mandate cannot change amount, so a downgrade ends the
  // current mandate at period end; the lower plan needs its own mandate,
  // which the billing page offers once the current period closes.
  let mandateCancelled = false;
  if (
    !isTrialing &&
    current.provider === "cashfree" &&
    current.cashfreeSubscriptionId
  ) {
    try {
      await manageCashfreeSubscription(
        current.cashfreeSubscriptionId,
        "CANCEL",
      );
      mandateCancelled = true;
    } catch (error) {
      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Could not update the Autopay mandate",
        },
        { status: 502 },
      );
    }
  }

  await prisma.subscription.update({
    where: { id: current.id },
    data: {
      pendingPlanKey: parsed.data.planKey,
      ...(mandateCancelled ? { status: "canceled" } : {}),
    },
  });

  await writeAudit(user.id, "billing.downgrade.scheduled", user.orgId, {
    from: currentPlanKey,
    to: parsed.data.planKey,
    effectiveAt,
    duringTrial: isTrialing,
  });

  return NextResponse.json({
    scheduled: true,
    planKey: parsed.data.planKey,
    effectiveAt,
    mandateCancelled,
    message: mandateCancelled
      ? "Your current plan stays active until the end of the billing period. Autopay for it has been stopped; you'll be asked to set up payment for the new plan when it starts."
      : undefined,
  });
}

/**
 * DELETE /api/billing/change — cancel a pending downgrade.
 */
export async function DELETE(req: Request) {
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
  const current = await prisma.subscription.findUnique({
    where: { orgId: user.orgId },
  });
  if (!current || !current.pendingPlanKey) {
    return NextResponse.json({ ok: true });
  }

  // Only cancel a scheduled *downgrade*. Do not clear a deferred purchase
  // of the same/higher plan bought during trial.
  const pendingIsLower =
    classifyPlanChange(current.planKey, current.pendingPlanKey) === "downgrade";
  if (!pendingIsLower) {
    return NextResponse.json({
      ok: false,
      error: "No scheduled downgrade to cancel.",
    });
  }

  // Scheduling the downgrade stopped Autopay; keeping the plan turns it back on.
  let mandateReactivated = false;
  if (
    current.status === "canceled" &&
    current.provider === "cashfree" &&
    current.cashfreeSubscriptionId
  ) {
    try {
      await manageCashfreeSubscription(
        current.cashfreeSubscriptionId,
        "ACTIVATE",
      );
      mandateReactivated = true;
    } catch (error) {
      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? `Could not restart Autopay: ${error.message}`
              : "Could not restart Autopay",
        },
        { status: 502 },
      );
    }
  }
  await prisma.subscription.update({
    where: { id: current.id },
    data: {
      pendingPlanKey: null,
      ...(mandateReactivated ? { status: "active" } : {}),
    },
  });
  await writeAudit(user.id, "billing.downgrade.cancelled", user.orgId, {
    cancelled: current.pendingPlanKey,
    mandateReactivated,
  });
  return NextResponse.json({ ok: true, mandateReactivated });
}
