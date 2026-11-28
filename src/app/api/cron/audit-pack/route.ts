import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { emailAuditPack } from "@/lib/compliance/audit-pack-mailer";
import { isScheduleDue } from "@/lib/compliance/audit-pack-schedule";
import { hasPlanFeature } from "@/lib/billing";
import { cronIdempotent, cronMarkDone } from "@/lib/cron-idempotent";

/**
 * Scheduled audit-pack delivery. Emails due packs to the org's auditor.
 * Guard with CRON_SECRET (Bearer) — hit by Vercel Cron or any scheduler.
 *
 * OPS-04: guarded by cronIdempotent.
 *
 *   curl -H "Authorization: Bearer $CRON_SECRET" .../api/cron/audit-pack
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const idem = await cronIdempotent("cron-audit-pack");
  if (!idem.ok) {
    return NextResponse.json({ error: "already running" }, { status: 409 });
  }

  try {
    const schedules = await prisma.auditPackSchedule.findMany({
      where: { enabled: true },
      include: {
        org: { select: { name: true, billingEmail: true } },
      },
    });

    const results: { orgId: string; orgName: string; delivered: boolean; error?: string }[] = [];

    for (const s of schedules) {
      if (!isScheduleDue(s) || !(await hasPlanFeature(s.orgId, "approvals"))) {
        continue;
      }

      try {
        await emailAuditPack(s.orgId, s.frameworkKey);
        results.push({ orgId: s.orgId, orgName: s.org.name, delivered: true });
      } catch (e) {
        results.push({
          orgId: s.orgId,
          orgName: s.org.name,
          delivered: false,
          error: e instanceof Error ? e.message : String(e),
        });
      }
    }

    return NextResponse.json({ ok: true, delivered: results.length, results });
  } finally {
    if (idem.status === "started") {
      await cronMarkDone("cron-audit-pack");
    }
  }
}
