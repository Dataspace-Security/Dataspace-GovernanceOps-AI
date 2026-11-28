import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { activateSubscription } from "@/lib/billing";

/**
 * Expired grants: move the organisation to Free and cancel any Autopay mandate.
 *
 * API-10 / DB-11 (docs/review/2026-11-22): the old version only flipped
 * `status` to "canceled" — the org could still hold an active mandate and a
 * non-free planKey, so `grantIsActive` alone was the only thing keeping
 * access blocked. This version actually falls the subscription to Free and
 * cancels the Cashfree mandate so the row and the payment provider agree.
 *
 * Guard with CRON_SECRET.
 *
 *   curl -H "Authorization: Bearer $CRON_SECRET" -X POST .../api/cron/expire-grants
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();

  // Find grants that have expired: comp grants with past compExpiresAt, or
  // legacy rows that were marked "canceled" by the previous version of this
  // cron but still have a non-free planKey.
  const expired = await prisma.subscription.findMany({
    where: {
      OR: [
        // Active comp grants whose expiry has passed.
        {
          status: "active",
          compExpiresAt: { not: null, lt: now },
        },
        // Legacy rows the previous version left in "canceled" state with a
        // non-free planKey — fall them to Free too.
        {
          status: "canceled",
          planKey: { not: "free" },
          currentPeriodEnd: { lt: now },
        },
      ],
    },
    select: { id: true, orgId: true, planKey: true, cashfreeSubscriptionId: true },
  });

  if (expired.length === 0) {
    return NextResponse.json({ expired: 0 });
  }

  const results = await Promise.all(
    expired.map(async (sub) => {
      // Cancel any Cashfree mandate for this grant.
      let mandateCancelled = false;
      if (sub.cashfreeSubscriptionId) {
        try {
          const { manageCashfreeSubscription } = await import(
            "@/lib/payments/cashfree-subscription"
          );
          await manageCashfreeSubscription(sub.cashfreeSubscriptionId, "CANCEL");
          mandateCancelled = true;
        } catch {
          // Best-effort; the subscription still falls to Free below.
        }
      }
      // Move the subscription to Free, clearing compExpiresAt.
      await activateSubscription(sub.orgId, "free", "monthly", "manual", {
        startImmediately: true,
        compExpiresAt: null,
      });
      await writeAudit(null, "admin.grant.expired", sub.orgId, {
        planKey: sub.planKey,
        mandateCancelled,
      });
      return { orgId: sub.orgId, planKey: sub.planKey, mandateCancelled };
    }),
  );

  return NextResponse.json({
    expired: results.length,
    results,
  });
}
