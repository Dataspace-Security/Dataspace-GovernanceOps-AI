import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole, ForbiddenError } from "@/lib/session";
import { openMandatePeriod, cancelPreviousMandateIfConfirmed } from "@/lib/billing";
import { parseMandateId } from "@/lib/payments/mandate-id";
import { fetchCashfreeSubscription } from "@/lib/payments/cashfree-subscription";
import { writeAudit } from "@/lib/audit";

const schema = z.object({ subscriptionId: z.string().min(3).max(80) });

/** Confirm native Cashfree mandate authorization after the hosted checkout returns. */
export async function POST(req: Request) {
  let user;
  try {
    user = await requireRole("ADMIN");
  } catch (error) {
    if (error instanceof ForbiddenError)
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    throw error;
  }
  if (!user.orgId)
    return NextResponse.json({ error: "No organisation" }, { status: 400 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });

  const sub = await prisma.subscription.findFirst({
    where: {
      orgId: user.orgId,
      cashfreeSubscriptionId: parsed.data.subscriptionId,
    },
    include: { plan: true },
  });
  if (!sub)
    return NextResponse.json(
      { error: "Subscription does not belong to this organisation" },
      { status: 403 },
    );

  let remote;
  try {
    remote = await fetchCashfreeSubscription(parsed.data.subscriptionId);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not verify subscription",
      },
      { status: 502 },
    );
  }

  await prisma.subscription.update({
    where: { id: sub.id },
    data: {
      cashfreeCfSubscriptionId:
        remote.cfSubscriptionId ?? sub.cashfreeCfSubscriptionId,
    },
  });

  const authorized =
    ["ACTIVE", "SUCCESS"].includes(remote.status) ||
    remote.authorizationStatus === "ACTIVE";
  if (!authorized) {
    return NextResponse.json({
      ok: false,
      pending: true,
      awaitingBankApproval: remote.status === "BANK_APPROVAL_PENDING",
      subscriptionStatus: remote.status,
      authorizationStatus: remote.authorizationStatus,
      nextScheduleDate: remote.nextScheduleDate,
    });
  }

  // The purchased plan is encoded in the mandate id (set at checkout).
  const mandate = parseMandateId(parsed.data.subscriptionId);
  const targetPlanKey = mandate?.planKey ?? sub.pendingPlanKey ?? sub.planKey;
  // Don't activate free/empty targets.
  if (!targetPlanKey || targetPlanKey === "free") {
    return NextResponse.json({
      ok: false,
      pending: true,
      subscriptionStatus: remote.status,
      authorizationStatus: remote.authorizationStatus,
      error: "No pending paid plan to activate",
    });
  }

  const cycle =
    mandate?.billingCycle ??
    (sub.billingCycle === "annual" ? "annual" : "monthly");

  // API-03 / API-04 (docs/review/2026-11-22): authorisation is a ₹1
  // refundable charge — it grants only a short *provisional* window (until
  // the first real debit is due) and records nothing as paid. The full paid
  // period and the paid invoice come from the successful debit webhook.
  // Activation is one-shot per mandate (activatedMandateId), so a replayed
  // callback or a failed-renewal retry cannot mint another free cycle.
  const activated = await openMandatePeriod(
    user.orgId,
    parsed.data.subscriptionId,
    targetPlanKey,
    cycle,
    remote.nextScheduleDate ? new Date(remote.nextScheduleDate) : null,
    remote.authorizationAmountPaise ?? null,
  );
  // One-shot: this mandate already opened a period — nothing changed.
  if (activated === null) {
    return NextResponse.json({
      ok: true,
      status: sub.status,
      planKey: sub.planKey,
      alreadyActive: true,
    });
  }

  // API-05: cancel the previous mandate now that the new one is confirmed.
  await cancelPreviousMandateIfConfirmed(user.orgId, parsed.data.subscriptionId);

  const deferred = activated.status === "trialing";
  // No invoice here: the deferred (purchase during trial) case is still
  // deferred; the paid case is invoiced by the debit webhook with the real
  // amount. The old "paid-at-list-price" invoice on authorisation is gone.

  await writeAudit(user.id, "billing.subscription.authorized", user.orgId, {
    subscriptionId: parsed.data.subscriptionId,
    cfSubscriptionId: remote.cfSubscriptionId,
    planKey: targetPlanKey,
    billingCycle: cycle,
  });
  return NextResponse.json({
    ok: true,
    status: activated.status,
    planKey: activated.planKey,
    deferred,
    startsAt: deferred ? (activated.trialEndsAt?.toISOString() ?? null) : null,
  });
}
