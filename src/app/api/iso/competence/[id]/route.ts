import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  ISO_COMPETENCE_STATUSES,
  ISO_COMPETENCE_EVIDENCE_TYPES,
} from "@/lib/iso/competence";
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
  personName: z.string().trim().max(200).optional().nullable(),
  requiredCompetence: z.string().trim().min(1).max(2000).optional(),
  evidenceType: z.enum(ISO_COMPETENCE_EVIDENCE_TYPES).optional(),
  evidenceRef: z.string().trim().max(500).optional().nullable(),
  status: z.enum(ISO_COMPETENCE_STATUSES).optional(),
  acquiredAt: dateStr.optional().nullable(),
  nextReviewDate: dateStr.optional().nullable(),
  controlCodes: z.array(z.string().max(16)).max(93).optional(),
  /** true = stamp a clause 7.2 competence review now; false = clear it. */
  reviewed: z.boolean().optional(),
});

async function ownsCompetence(orgId: string, id: string) {
  const r = await prisma.isoCompetence.findUnique({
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
  if (!(await ownsCompetence(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  // The competence-review timestamp is recorded server-side so it reflects when
  // the review actually happened (clause 7.2); `reviewed: false` clears it.
  const review =
    d.reviewed === undefined
      ? {}
      : d.reviewed
        ? { lastReviewedAt: new Date() }
        : { lastReviewedAt: null };
  await prisma.isoCompetence.update({
    where: { id, orgId },
    data: {
      ...(d.roleTitle !== undefined ? { roleTitle: d.roleTitle } : {}),
      ...(d.personName !== undefined
        ? { personName: d.personName || null }
        : {}),
      ...(d.requiredCompetence !== undefined
        ? { requiredCompetence: d.requiredCompetence }
        : {}),
      ...(d.evidenceType !== undefined ? { evidenceType: d.evidenceType } : {}),
      ...(d.evidenceRef !== undefined
        ? { evidenceRef: d.evidenceRef || null }
        : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.acquiredAt !== undefined
        ? {
            acquiredAt: d.acquiredAt
              ? new Date(`${d.acquiredAt}T00:00:00.000Z`)
              : null,
          }
        : {}),
      ...(d.nextReviewDate !== undefined
        ? {
            nextReviewDate: d.nextReviewDate
              ? new Date(`${d.nextReviewDate}T00:00:00.000Z`)
              : null,
          }
        : {}),
      ...(d.controlCodes !== undefined ? { controlCodes: d.controlCodes } : {}),
      ...review,
    },
  });
  await writeAudit(user.id, "iso.competence.update", id, {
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
  if (!(await ownsCompetence(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoCompetence.delete({ where: { id, orgId } });
  await writeAudit(user.id, "iso.competence.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
