import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

/**
 * Cross-border transfer register (§16; XBT). Records transfers with their
 * destination, categories and legal basis. Admin + org, audited, IDOR-safe.
 */
async function requireAdminOrg() {
  const user = await requireUser();
  if (!user.orgId || !hasRole(user.role, "ADMIN")) return null;
  return user;
}

const createSchema = z.object({
  destination: z.string().min(1).max(120),
  recipient: z.string().max(200).optional().nullable(),
  purpose: z.string().max(300).optional().nullable(),
  dataCategories: z.array(z.string().max(80)).max(50).default([]),
  basis: z.string().max(120).optional().nullable(),
  safeguards: z.string().max(2000).optional().nullable(),
  status: z.enum(["active", "ceased"]).default("active"),
  notes: z.string().max(2000).optional().nullable(),
});

export async function POST(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const d = parsed.data;
  const created = await prisma.crossBorderTransfer.create({
    data: {
      orgId: user.orgId!,
      destination: d.destination.trim(),
      recipient: d.recipient?.trim() || null,
      purpose: d.purpose?.trim() || null,
      dataCategories: d.dataCategories.map((c) => c.trim()).filter(Boolean),
      basis: d.basis?.trim() || null,
      safeguards: d.safeguards?.trim() || null,
      status: d.status,
      notes: d.notes?.trim() || null,
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "cross-border.create",
      target: created.id,
    },
  });
  return NextResponse.json({ ok: true, id: created.id });
}

const patchSchema = createSchema.partial();

export async function PATCH(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const existing = await prisma.crossBorderTransfer.findFirst({
    where: { id, orgId: user.orgId! },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const d = parsed.data;
  await prisma.crossBorderTransfer.update({
    where: { id },
    data: {
      destination: d.destination?.trim() || existing.destination,
      recipient:
        d.recipient === undefined
          ? existing.recipient
          : d.recipient?.trim() || null,
      purpose:
        d.purpose === undefined ? existing.purpose : d.purpose?.trim() || null,
      dataCategories: d.dataCategories
        ? d.dataCategories.map((c) => c.trim()).filter(Boolean)
        : existing.dataCategories,
      basis: d.basis === undefined ? existing.basis : d.basis?.trim() || null,
      safeguards:
        d.safeguards === undefined
          ? existing.safeguards
          : d.safeguards?.trim() || null,
      status: d.status ?? existing.status,
      notes: d.notes === undefined ? existing.notes : d.notes?.trim() || null,
    },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "cross-border.update", target: id },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const existing = await prisma.crossBorderTransfer.findFirst({
    where: { id, orgId: user.orgId! },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.crossBorderTransfer.delete({ where: { id } });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "cross-border.delete", target: id },
  });
  return NextResponse.json({ ok: true });
}
