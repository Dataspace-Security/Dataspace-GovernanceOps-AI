import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { runConnectorSync } from "@/lib/connectors/sync";
import { cronIdempotent, cronMarkDone, cronMarkError } from "@/lib/cron-idempotent";

/**
 * Scheduled connector sync. Runs every connected integration across orgs,
 * writing fresh Evidence + a SyncRun per connector. Guard with CRON_SECRET
 * (Bearer) — hit by Vercel Cron or any external scheduler.
 *
 * OPS-04: guarded by cronIdempotent so a double-fire cannot run the handler
 * twice for the same job window.
 *
 *   curl -H "Authorization: Bearer $CRON_SECRET" .../api/cron/connector-sync
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const idem = await cronIdempotent("cron-connector-sync");
  if (!idem.ok) {
    return NextResponse.json({ error: "already running" }, { status: 409 });
  }

  try {
    // API-14: only genuinely-connected connectors have a live evidence source.
    // `mock`-status connectors are dev/demo placeholders with no credentials,
    // so a scheduled sync of them would just record error runs — skip them.
    const connectors = await prisma.connector.findMany({
      where: { status: "connected" },
      select: { orgId: true, provider: true },
    });

    const results: {
      orgId: string;
      provider: string;
      itemsCreated?: number;
      error?: string;
    }[] = [];
    for (const c of connectors) {
      try {
        const r = await runConnectorSync(c.orgId, c.provider);
        results.push({
          orgId: c.orgId,
          provider: c.provider,
          itemsCreated: r.itemsCreated,
        });
      } catch (e) {
        results.push({
          orgId: c.orgId,
          provider: c.provider,
          error: e instanceof Error ? e.message : String(e),
        });
      }
    }

    return NextResponse.json({ ok: true, ran: results.length, results });
  } finally {
    if (idem.status === "started") {
      await cronMarkDone("cron-connector-sync");
    }
  }
}
