import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

/**
 * The org's notified-restricted country list (§16(1); XBT). Admin + org,
 * audited, unique per (org, country).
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
  country: z.string().min(1).max(120),
  note: z.string().max(500).optional().nullable(),
});

export async function POST(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const country = parsed.data.country.trim();
  const note = parsed.data.note?.trim() || null;
  const orgId = user.orgId!;
  // Idempotent add: unique per (orgId, country).
  const row = await prisma.restrictedCountry.upsert({
    where: { orgId_country: { orgId, country } },
    create: { orgId, country, note },
    update: { note },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "restricted-country.add",
      target: row.id,
    },
  });
  return NextResponse.json({ ok: true, id: row.id });
}

export async function DELETE(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const existing = await prisma.restrictedCountry.findFirst({
    where: { id, orgId: user.orgId! },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.restrictedCountry.delete({ where: { id } });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "restricted-country.remove", target: id },
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
