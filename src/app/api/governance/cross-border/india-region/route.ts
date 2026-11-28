import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

/**
 * S47-2 — an org's admin-editable additions to the India cloud-region allow-list
 * used for §16 cross-border determination. Extends the built-in
 * DEFAULT_INDIA_REGIONS. Admin + org, audited, unique per (org, code).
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
  code: z.string().min(1).max(120),
  note: z.string().max(500).optional().nullable(),
});

export async function POST(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  // Normalise so it matches the region strings compared in isCrossBorder().
  const code = parsed.data.code.trim().toLowerCase();
  if (!code) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const note = parsed.data.note?.trim() || null;
  const orgId = user.orgId!;
  const row = await prisma.indiaRegion.upsert({
    where: { orgId_code: { orgId, code } },
    create: { orgId, code, note },
    update: { note },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "india-region.add", target: row.id },
  });
  return NextResponse.json({ ok: true, id: row.id });
}

export async function DELETE(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const existing = await prisma.indiaRegion.findFirst({
    where: { id, orgId: user.orgId! },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.indiaRegion.delete({ where: { id } });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "india-region.remove", target: id },
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
