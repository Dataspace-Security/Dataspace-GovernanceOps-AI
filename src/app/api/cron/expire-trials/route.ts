import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { safeHandler } from "@/lib/api-guard";
import { writeAudit } from "@/lib/audit";

/**
 * POST /api/cron/expire-trials
 * Find subscriptions with status=trialing and trialEndsAt in the past,
 * set status to "past_due" so the org falls back to the free plan.
 * This should be called daily via a cron job.
 */
export async function POST(req: Request) {
  const auth = req.headers.get("authorization");
  if (!auth || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const expired = await prisma.subscription.findMany({
    where: {
      status: "trialing",
      trialEndsAt: { not: null, lte: now },
    },
    select: { id: true, orgId: true, planKey: true, trialEndsAt: true },
  });

  let expiredCount = 0;
  for (const sub of expired) {
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { status: "past_due", trialEndsAt: null },
    });
    await writeAudit(null, "billing.trial_expired", sub.orgId, {
      subscriptionId: sub.id,
      planKey: sub.planKey,
      trialEndsAt: sub.trialEndsAt,
    });
    expiredCount++;
  }

  return NextResponse.json({ expiredCount, trials: expired.length });
}

export { POST as safePOST };
