import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_OBJECTIVE_STATUSES } from "@/lib/iso/objectives";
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
  description: z.string().trim().max(2000).optional().nullable(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  metric: z.string().trim().max(300).optional().nullable(),
  unit: z.string().trim().max(40).optional().nullable(),
  baseline: z.number().finite().optional().nullable(),
  target: z.number().finite().optional().nullable(),
  current: z.number().finite().optional().nullable(),
  dueDate: dateStr.optional().nullable(),
  status: z.enum(ISO_OBJECTIVE_STATUSES).optional(),
  controlCodes: z.array(z.string().max(16)).max(93).optional(),
  /** true = stamp a clause 6.2(d) monitoring review now; false = clear it. */
  reviewed: z.boolean().optional(),
});

async function ownsObjective(orgId: string, id: string) {
  const r = await prisma.isoObjective.findUnique({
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
  if (!(await ownsObjective(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  // The monitoring-review timestamp is recorded server-side so it reflects when
  // the review actually happened (clause 6.2 d); `reviewed: false` clears it.
  const review =
    d.reviewed === undefined
      ? {}
      : d.reviewed
        ? { lastReviewedAt: new Date() }
        : { lastReviewedAt: null };
  await prisma.isoObjective.update({
    where: { id, orgId },
    data: {
      ...(d.title !== undefined ? { title: d.title } : {}),
      ...(d.description !== undefined
        ? { description: d.description || null }
        : {}),
      ...(d.ownerRole !== undefined ? { ownerRole: d.ownerRole || null } : {}),
      ...(d.metric !== undefined ? { metric: d.metric || null } : {}),
      ...(d.unit !== undefined ? { unit: d.unit || null } : {}),
      ...(d.baseline !== undefined ? { baseline: d.baseline } : {}),
      ...(d.target !== undefined ? { target: d.target } : {}),
      ...(d.current !== undefined ? { current: d.current } : {}),
      ...(d.dueDate !== undefined
        ? {
            dueDate: d.dueDate ? new Date(`${d.dueDate}T00:00:00.000Z`) : null,
          }
        : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.controlCodes !== undefined ? { controlCodes: d.controlCodes } : {}),
      ...review,
    },
  });
  await writeAudit(user.id, "iso.objective.update", id, {
    orgId,
    ...(d.reviewed !== undefined ? { reviewed: d.reviewed } : {}),
  });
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
  if (!(await ownsObjective(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoObjective.delete({ where: { id, orgId } });
  await writeAudit(user.id, "iso.objective.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
