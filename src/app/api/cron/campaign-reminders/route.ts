import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cronIdempotent, cronMarkDone } from "@/lib/cron-idempotent";

/**
 * Scheduled campaign maintenance (EN-5). Flags non-responders on past-due
 * active campaigns as `overdue` so the status board + escalation surface them.
 * Guard with CRON_SECRET (Bearer) — hit by Vercel Cron or any scheduler.
 *
 * OPS-04: guarded by cronIdempotent.
 *
 *   curl -H "Authorization: Bearer $CRON_SECRET" .../api/cron/campaign-reminders
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const idem = await cronIdempotent("cron-campaign-reminders");
  if (!idem.ok) {
    return NextResponse.json({ error: "already running" }, { status: 409 });
  }

  try {
    const now = new Date();
    const dueCampaigns = await prisma.campaign.findMany({
      where: { status: "active", dueAt: { lt: now } },
      select: { id: true },
    });

    const res = await prisma.campaignRecipient.updateMany({
      where: {
        campaignId: { in: dueCampaigns.map((c) => c.id) },
        submittedAt: null,
        status: { in: ["sent", "opened"] },
      },
      data: { status: "overdue" },
    });

    return NextResponse.json({
      pastDueCampaigns: dueCampaigns.length,
      markedOverdue: res.count,
    });
  } finally {
    if (idem.status === "started") {
      await cronMarkDone("cron-campaign-reminders");
    }
  }
}
