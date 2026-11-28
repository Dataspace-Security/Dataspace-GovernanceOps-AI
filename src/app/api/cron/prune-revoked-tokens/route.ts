import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cronIdempotent, cronMarkDone } from "@/lib/cron-idempotent";

/**
 * Prunes expired RevokedToken rows (jti blocklist). These are inserted on logout
 * with an expiresAt matching the session's maxAge; after that window the JTI
 * can never be replayed anyway, so safe to delete.
 *
 * OPS-04: guarded by cronIdempotent.
 *
 * Guard with CRON_SECRET.
 *
 *   curl -H "Authorization: Bearer $CRON_SECRET" -X POST .../api/cron/prune-revoked-tokens
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const idem = await cronIdempotent("cron-prune-revoked-tokens");
  if (!idem.ok) {
    return NextResponse.json({ error: "already running" }, { status: 409 });
  }

  try {
    const now = new Date();
    const res = await prisma.revokedToken.deleteMany({
      where: { expiresAt: { lt: now } },
    });

    return NextResponse.json({ deleted: res.count });
  } finally {
    if (idem.status === "started") {
      await cronMarkDone("cron-prune-revoked-tokens");
    }
  }
}
