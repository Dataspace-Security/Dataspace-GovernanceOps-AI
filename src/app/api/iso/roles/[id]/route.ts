import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_ROLE_AREAS, ISO_ROLE_STATUSES } from "@/lib/iso/roles";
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
  roleTitle: z.string().trim().min(1).max(200).optional(),
  assignee: z.string().trim().max(200).optional().nullable(),
  responsibilities: z.string().trim().min(1).max(4000).optional(),
  authority: z.string().trim().max(4000).optional().nullable(),
  area: z.enum(ISO_ROLE_AREAS).optional(),
  ensuresConformance: z.boolean().optional(),
  reportsPerformance: z.boolean().optional(),
  status: z.enum(ISO_ROLE_STATUSES).optional(),
  nextReviewDate: dateStr.optional().nullable(),
  /** true = stamp a 5.3 review now; false = clear it. */
  reviewed: z.boolean().optional(),
});

async function ownsRole(orgId: string, id: string) {
  const r = await prisma.isoRole.findUnique({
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
  if (!(await ownsRole(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  // The review timestamp is recorded server-side so it reflects when the
  // role was actually re-confirmed (clause 5.3); `reviewed: false` clears it.
  const review =
    d.reviewed === undefined
      ? {}
      : d.reviewed
        ? { lastReviewedAt: new Date() }
        : { lastReviewedAt: null };
  await prisma.isoRole.update({
    where: { id, orgId },
    data: {
      ...(d.roleTitle !== undefined ? { roleTitle: d.roleTitle } : {}),
      ...(d.assignee !== undefined ? { assignee: d.assignee || null } : {}),
      ...(d.responsibilities !== undefined
        ? { responsibilities: d.responsibilities }
        : {}),
      ...(d.authority !== undefined ? { authority: d.authority || null } : {}),
      ...(d.area !== undefined ? { area: d.area } : {}),
      ...(d.ensuresConformance !== undefined
        ? { ensuresConformance: d.ensuresConformance }
        : {}),
      ...(d.reportsPerformance !== undefined
        ? { reportsPerformance: d.reportsPerformance }
        : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.nextReviewDate !== undefined
        ? {
            nextReviewDate: d.nextReviewDate
              ? new Date(`${d.nextReviewDate}T00:00:00.000Z`)
              : null,
          }
        : {}),
      ...review,
    },
  });
  await writeAudit(user.id, "iso.role.update", id, {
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
  if (!(await ownsRole(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoRole.delete({ where: { id, orgId } });
  await writeAudit(user.id, "iso.role.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
