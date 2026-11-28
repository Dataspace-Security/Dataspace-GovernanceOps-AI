import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { cronIdempotent, cronMarkDone } from "@/lib/cron-idempotent";

/**
 * S46-1 hardening — purge stale DsrVerification rows. Each pending verification
 * holds a data principal's name + email (personal data) while an OTP is
 * outstanding. Once the OTP is confirmed the content is copied into the
 * DsrRequest, and unconfirmed rows are only useful until they expire. This
 * sweep deletes anything past a 24h grace window beyond the 15-min OTP TTL,
 * covering both consumed and abandoned rows so PII is not retained indefinitely.
 *
 * OPS-04: guarded by cronIdempotent.
 *
 * Guard with CRON_SECRET (Bearer), mirroring the retention-sweep cron.
 *
 *   curl -X POST -H "Authorization: Bearer $CRON_SECRET" .../api/cron/verification-purge
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const idem = await cronIdempotent("cron-verification-purge");
  if (!idem.ok) {
    return NextResponse.json({ error: "already running" }, { status: 409 });
  }

  try {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const { count } = await prisma.dsrVerification.deleteMany({
      where: { expiresAt: { lt: cutoff } },
    });

    if (count > 0) {
      await writeAudit(null, "dsr.verification.purge", undefined, {
        deleted: count,
      });
    }

    return NextResponse.json({ ok: true, deleted: count });
  } finally {
    if (idem.status === "started") {
      await cronMarkDone("cron-verification-purge");
    }
  }
}
