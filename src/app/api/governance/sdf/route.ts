import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

/**
 * Significant Data Fiduciary §10 config (SDF). Upserts the classification flag
 * and the periodic DPIA / data-audit cadences. Admin + org, audited, one per org.
 */
async function requireAdminOrg() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) return null;
  return user;
}

const schema = z.object({
  classified: z.boolean().default(false),
  dpiaCadenceDays: z.number().int().min(1).max(3650).default(365),
  auditCadenceDays: z.number().int().min(1).max(3650).default(365),
  notes: z.string().max(2000).optional().nullable(),
});

export async function POST(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const d = parsed.data;
  const orgId = user.orgId!;
  const data = {
    classified: d.classified,
    dpiaCadenceDays: d.dpiaCadenceDays,
    auditCadenceDays: d.auditCadenceDays,
    notes: d.notes?.trim() || null,
  };
  await prisma.sdfConfig.upsert({
    where: { orgId },
    create: { orgId, ...data },
    update: data,
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "sdf.config", target: orgId },
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
