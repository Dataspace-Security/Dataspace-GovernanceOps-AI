import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";

/**
 * Cancels manual Super-Admin comp grants whose `compExpiresAt` has passed, so
 * their stored status matches reality (entitlement already lapses on read via
 * grantIsActive — this is housekeeping + an audit trail). Guard with CRON_SECRET.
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
  const expired = await prisma.subscription.findMany({
    where: {
      status: { in: ["active", "trialing"] },
      compExpiresAt: { not: null, lt: now },
    },
    select: { orgId: true, planKey: true },
  });

  if (expired.length === 0) {
    return NextResponse.json({ expired: 0 });
  }

  const res = await prisma.subscription.updateMany({
    where: { orgId: { in: expired.map((s) => s.orgId) } },
    data: { status: "canceled" },
  });
  await Promise.all(
    expired.map((s) =>
      writeAudit(null, "admin.grant.expired", s.orgId, { planKey: s.planKey }),
    ),
  );

  return NextResponse.json({ expired: res.count });
}
