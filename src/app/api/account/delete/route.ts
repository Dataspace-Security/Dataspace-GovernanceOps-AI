import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const schema = z.object({ confirm: z.literal("DELETE") });

/**
 * DPDP right to erasure: deletes the requesting user's account and all data
 * that cascades from it. Idempotent-ish; the session must then be cleared.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Type DELETE to confirm" },
      { status: 422 },
    );
  }

  // Record the request before the actor row disappears.
  await writeAudit(user.id, "account.delete", user.id);

  // Cascades remove entitlements, progress, attempts, certificates, etc.
  await prisma.user.delete({ where: { id: user.id } });

  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
