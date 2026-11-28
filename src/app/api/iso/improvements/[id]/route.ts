import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  ISO_IMPROVEMENT_SOURCES,
  ISO_IMPROVEMENT_STATUSES,
  ISO_IMPROVEMENT_PRIORITIES,
} from "@/lib/iso/improvement";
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
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().min(1).max(4000).optional(),
  source: z.enum(ISO_IMPROVEMENT_SOURCES).optional(),
  benefit: z.string().trim().max(4000).optional().nullable(),
  outcome: z.string().trim().max(4000).optional().nullable(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  priority: z.enum(ISO_IMPROVEMENT_PRIORITIES).optional(),
  status: z.enum(ISO_IMPROVEMENT_STATUSES).optional(),
  targetDate: dateStr.optional().nullable(),
});

async function ownsImprovement(orgId: string, id: string) {
  const r = await prisma.isoImprovement.findUnique({
    where: { id },
    select: { orgId: true },
  });
  return !!r && r.orgId === orgId;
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
  if (!(await ownsImprovement(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  // completedAt is stamped server-side when the status moves to/away from
  // implemented, so it reflects when the improvement was actually realised.
  const completed =
    d.status === undefined
      ? {}
      : d.status === "implemented"
        ? { completedAt: new Date() }
        : { completedAt: null };
  await prisma.isoImprovement.update({
    where: { id, orgId },
    data: {
      ...(d.title !== undefined ? { title: d.title } : {}),
      ...(d.description !== undefined ? { description: d.description } : {}),
      ...(d.source !== undefined ? { source: d.source } : {}),
      ...(d.benefit !== undefined ? { benefit: d.benefit || null } : {}),
      ...(d.outcome !== undefined ? { outcome: d.outcome || null } : {}),
      ...(d.ownerRole !== undefined ? { ownerRole: d.ownerRole || null } : {}),
      ...(d.priority !== undefined ? { priority: d.priority } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.targetDate !== undefined
        ? {
            targetDate: d.targetDate
              ? new Date(`${d.targetDate}T00:00:00.000Z`)
              : null,
          }
        : {}),
      ...completed,
    },
  });
  await writeAudit(user.id, "iso.improvement.update", id, { orgId });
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
  if (!(await ownsImprovement(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoImprovement.delete({ where: { id, orgId } });
  await writeAudit(user.id, "iso.improvement.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
