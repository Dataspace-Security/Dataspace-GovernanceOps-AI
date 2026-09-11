import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole, ForbiddenError } from "@/lib/session";
import { activateSubscription } from "@/lib/billing";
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

  const targetPlanKey = sub.pendingPlanKey ?? sub.planKey;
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

  const activated = await activateSubscription(
    user.orgId,
    targetPlanKey,
    sub.billingCycle,
    "cashfree",
  );
  await writeAudit(user.id, "billing.subscription.authorized", user.orgId, {
    subscriptionId: parsed.data.subscriptionId,
    cfSubscriptionId: remote.cfSubscriptionId,
    planKey: targetPlanKey,
    billingCycle: sub.billingCycle,
  });
  return NextResponse.json({
    ok: true,
    status: activated.status,
    planKey: activated.planKey,
    deferred: activated.status === "trialing",
    startsAt: activated.trialEndsAt?.toISOString() ?? null,
  });
}
