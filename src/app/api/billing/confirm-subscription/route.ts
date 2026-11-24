import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole, ForbiddenError } from "@/lib/session";
import { activateSubscription, isAlreadyActiveFor } from "@/lib/billing";
import { parseMandateId } from "@/lib/payments/mandate-id";
import { fetchCashfreeSubscription } from "@/lib/payments/cashfree-subscription";
import { writeAudit } from "@/lib/audit";
import {
  periodFromSubscriptionEnd,
  recordSubscriptionInvoice,
} from "@/lib/invoices/record";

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
  // Idempotent: the billing page retries this call; a plan that is already
  // active on an unexpired period must not have its period extended again.
  if (isAlreadyActiveFor(sub, targetPlanKey, new Date())) {
    return NextResponse.json({
      ok: true,
      status: sub.status,
      planKey: sub.planKey,
      alreadyActive: true,
    });
  }
  const activated = await activateSubscription(
    user.orgId,
    targetPlanKey,
    cycle,
    "cashfree",
  );
  const deferred = activated.status === "trialing";
  const period =
    !deferred && activated.currentPeriodEnd
      ? periodFromSubscriptionEnd(activated.currentPeriodEnd, cycle)
      : undefined;

  await recordSubscriptionInvoice({
    orgId: user.orgId,
    subscriptionId: activated.id,
    planKey: targetPlanKey,
    billingCycle: cycle,
    paymentId: `autopay_${parsed.data.subscriptionId}`,
    deferred,
    trialEndsAt: activated.trialEndsAt,
    periodStart: period?.periodStart,
    periodEnd: period?.periodEnd,
    event: deferred
      ? "billing.confirm_subscription_deferred"
      : "billing.confirm_subscription",
  });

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
