import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

/**
 * Retention policy CRUD (RET-2, DPDP §8(7)). Admin + governance org. A policy
 * sets how long a category / data store / consent purpose may be kept and what
 * triggers erasure; `legalHold` suspends erasure for that policy.
 */
const schema = z.object({
  name: z.string().min(1).max(160),
  scope: z.enum(["category", "store", "purpose"]),
  targetRef: z.string().max(200).optional().nullable(),
  periodDays: z.number().int().min(0).max(36500),
  trigger: z
    .enum(["purpose_served", "consent_withdrawn", "fixed_duration"])
    .default("purpose_served"),
  legalHold: z.boolean().default(false),
  notes: z.string().max(2000).optional().nullable(),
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
  const policy = await prisma.retentionPolicy.create({
    data: {
      orgId: user.orgId!,
      name: d.name.trim(),
      scope: d.scope,
      targetRef: d.targetRef?.trim() || null,
      periodDays: d.periodDays,
      trigger: d.trigger,
      legalHold: d.legalHold,
      notes: d.notes?.trim() || null,
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "retention-policy.create",
      target: policy.id,
    },
  });
  return NextResponse.json({ ok: true, id: policy.id });
}

export async function PATCH(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const existing = await prisma.retentionPolicy.findFirst({
    where: { id, orgId: user.orgId! },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const d = parsed.data;
  await prisma.retentionPolicy.update({
    where: { id },
    data: {
      name: d.name.trim(),
      scope: d.scope,
      targetRef: d.targetRef?.trim() || null,
      periodDays: d.periodDays,
      trigger: d.trigger,
      legalHold: d.legalHold,
      notes: d.notes?.trim() || null,
    },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "retention-policy.update", target: id },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const existing = await prisma.retentionPolicy.findFirst({
    where: { id, orgId: user.orgId! },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.retentionPolicy.delete({ where: { id } });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "retention-policy.delete", target: id },
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
