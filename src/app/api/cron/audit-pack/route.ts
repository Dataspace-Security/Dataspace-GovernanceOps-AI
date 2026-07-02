import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { emailAuditPack } from "@/lib/compliance/audit-pack-mailer";
import { isScheduleDue } from "@/lib/compliance/audit-pack-schedule";
import { hasPlanFeature } from "@/lib/billing";
import { writeAudit } from "@/lib/audit";

/**
 * Scheduled Audit Pack delivery. For every enabled, due schedule, generate the
 * pack PDF and email it to its recipients, then stamp lastRunAt. Guard with
 * CRON_SECRET (Bearer) — hit by Vercel Cron or any external scheduler.
 *
 *   curl -X POST -H "Authorization: Bearer $CRON_SECRET" .../api/cron/audit-pack
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const schedules = await prisma.auditPackSchedule.findMany({
    where: { enabled: true },
  });

  const results: {
    orgId: string;
    sent?: number;
    skipped?: string;
    error?: string;
  }[] = [];
  for (const s of schedules) {
    if (!isScheduleDue(s, now)) continue;
    // Re-check entitlement at delivery time so a lapsed/downgraded org stops
    // receiving the paid Audit Pack (the schedule row may outlive the plan).
    if (!(await hasPlanFeature(s.orgId, "governance"))) {
      results.push({ orgId: s.orgId, skipped: "not entitled" });
      continue;
    }
    try {
      await emailAuditPack(s.orgId, s.recipients, s.framework);
      await prisma.auditPackSchedule.update({
        where: { id: s.id },
        data: { lastRunAt: now },
      });
      await writeAudit(null, "audit-pack.email-scheduled", s.orgId);
      results.push({ orgId: s.orgId, sent: s.recipients.length });
    } catch (e) {
      results.push({
        orgId: s.orgId,
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }

  return NextResponse.json({ ok: true, delivered: results.length, results });
}
