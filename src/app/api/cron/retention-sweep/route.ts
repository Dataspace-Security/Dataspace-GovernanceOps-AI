import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRetentionWorklist } from "@/lib/governance/retention-queries";
import { writeAudit } from "@/lib/audit";
import { cronIdempotent, cronMarkDone } from "@/lib/cron-idempotent";

/**
 * Nightly retention sweep (RET-4, DPDP §8(7)). For every org with retention
 * policies, recompute the due-for-erasure worklist and record a summary in the
 * audit log when anything is overdue or due soon.
 *
 * OPS-04: guarded by cronIdempotent.
 *
 * FAIL-SAFE BY DESIGN: this cron NEVER deletes personal data. Erasure is a
 * human decision recorded via POST /api/retention/action; the sweep only
 * surfaces what needs attention. Guard with CRON_SECRET (Bearer).
 *
 *   curl -X POST -H "Authorization: Bearer $CRON_SECRET" .../api/cron/retention-sweep
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const idem = await cronIdempotent("cron-retention-sweep");
  if (!idem.ok) {
    return NextResponse.json({ error: "already running" }, { status: 409 });
  }

  try {
    const now = new Date();
    const orgs = await prisma.retentionPolicy.findMany({
      distinct: ["orgId"],
      select: { orgId: true },
    });

    const results: {
      orgId: string;
      overdue?: number;
      dueSoon?: number;
      error?: string;
    }[] = [];
    for (const { orgId } of orgs) {
      try {
        const { summary } = await getRetentionWorklist(orgId, now);
        if (summary.overdue > 0 || summary.dueSoon > 0) {
          await writeAudit(null, "retention.sweep", orgId);
        }
        results.push({
          orgId,
          overdue: summary.overdue,
          dueSoon: summary.dueSoon,
        });
      } catch (e) {
        results.push({
          orgId,
          error: e instanceof Error ? e.message : String(e),
        });
      }
    }

    return NextResponse.json({ ok: true, swept: results.length, results });
  } finally {
    if (idem.status === "started") {
      await cronMarkDone("cron-retention-sweep");
    }
  }
}
