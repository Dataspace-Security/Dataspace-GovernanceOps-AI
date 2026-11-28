import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_CHANGE_TYPES, ISO_CHANGE_STATUSES } from "@/lib/iso/changes";
import { writeAudit } from "@/lib/audit";

// YYYY-MM-DD that is also a real calendar date (rejects 2026-13-45, 2026-02-30).
const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => {
    const d = new Date(`${s}T00:00:00.000Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, "Invalid calendar date");

const patchSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  description: z.string().trim().min(1).max(4000).optional(),
  reason: z.string().trim().max(2000).optional().nullable(),
  impact: z.string().trim().max(4000).optional().nullable(),
  changeType: z.enum(ISO_CHANGE_TYPES).optional(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  status: z.enum(ISO_CHANGE_STATUSES).optional(),
  controlCodes: z.array(z.string().max(16)).max(93).optional(),
  targetDate: dateStr.optional().nullable(),
});

async function getChange(orgId: string, id: string) {
  const r = await prisma.isoChange.findUnique({
    where: { id },
    select: { orgId: true, status: true },
  });
  return r && r.orgId === orgId ? r : null;
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const existing = await getChange(orgId, id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  // The completion timestamp is recorded server-side: stamp it when the change
  // first moves to "implemented"; clear it if it moves back out (6.3).
  let implemented = {};
  if (d.status !== undefined && d.status !== existing.status) {
    if (d.status === "implemented") implemented = { implementedAt: new Date() };
    else if (existing.status === "implemented")
      implemented = { implementedAt: null };
  }
  await prisma.isoChange.update({
    where: { id, orgId },
    data: {
      ...(d.title !== undefined ? { title: d.title } : {}),
      ...(d.description !== undefined ? { description: d.description } : {}),
      ...(d.reason !== undefined ? { reason: d.reason || null } : {}),
      ...(d.impact !== undefined ? { impact: d.impact || null } : {}),
      ...(d.changeType !== undefined ? { changeType: d.changeType } : {}),
      ...(d.ownerRole !== undefined ? { ownerRole: d.ownerRole || null } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.controlCodes !== undefined ? { controlCodes: d.controlCodes } : {}),
      ...(d.targetDate !== undefined
        ? {
            targetDate: d.targetDate
              ? new Date(`${d.targetDate}T00:00:00.000Z`)
              : null,
          }
        : {}),
      ...implemented,
    },
  });
  await writeAudit(user.id, "iso.change.update", id, { orgId });
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  if (!(await getChange(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoChange.delete({ where: { id, orgId } });
  await writeAudit(user.id, "iso.change.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
