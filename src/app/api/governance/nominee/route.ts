import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

/**
 * Nominee register (DPDP §14 — a data principal's right to nominate). Admin +
 * org, audited. IDOR-safe delete (where id + orgId).
 */
const schema = z.object({
  principalRef: z.string().min(1).max(200),
  principalName: z.string().max(160).optional().nullable(),
  nomineeName: z.string().min(1).max(160),
  nomineeEmail: z.string().max(200).optional().nullable(),
  relationship: z.string().max(120).optional().nullable(),
  note: z.string().max(2000).optional().nullable(),
});

async function requireAdminOrg() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) return null;
  return user;
}

export async function POST(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const d = parsed.data;
  const created = await prisma.nominee.create({
    data: {
      orgId: user.orgId!,
      principalRef: d.principalRef.trim(),
      principalName: d.principalName?.trim() || null,
      nomineeName: d.nomineeName.trim(),
      nomineeEmail: d.nomineeEmail?.trim() || null,
      relationship: d.relationship?.trim() || null,
      note: d.note?.trim() || null,
    },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "nominee.create", target: created.id },
  });
  return NextResponse.json({ ok: true, id: created.id });
}

export async function DELETE(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const existing = await prisma.nominee.findFirst({
    where: { id, orgId: user.orgId! },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.nominee.delete({ where: { id } });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "nominee.delete", target: id },
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
