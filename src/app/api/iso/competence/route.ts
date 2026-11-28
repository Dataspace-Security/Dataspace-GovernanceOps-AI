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

const schema = z.object({
  roleTitle: z.string().trim().min(1).max(200),
  personName: z.string().trim().max(200).optional().nullable(),
  requiredCompetence: z.string().trim().min(1).max(2000),
  evidenceType: z.enum(ISO_COMPETENCE_EVIDENCE_TYPES).default("training"),
  evidenceRef: z.string().trim().max(500).optional().nullable(),
  status: z.enum(ISO_COMPETENCE_STATUSES).default("planned"),
  acquiredAt: dateStr.optional().nullable(),
  nextReviewDate: dateStr.optional().nullable(),
  controlCodes: z.array(z.string().max(16)).max(93).default([]),
});

export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  const row = await prisma.isoCompetence.create({
    data: {
      orgId,
      roleTitle: d.roleTitle,
      personName: d.personName || null,
      requiredCompetence: d.requiredCompetence,
      evidenceType: d.evidenceType,
      evidenceRef: d.evidenceRef || null,
      status: d.status,
      acquiredAt: d.acquiredAt
        ? new Date(`${d.acquiredAt}T00:00:00.000Z`)
        : null,
      nextReviewDate: d.nextReviewDate
        ? new Date(`${d.nextReviewDate}T00:00:00.000Z`)
        : null,
      controlCodes: d.controlCodes,
    },
  });
  await writeAudit(user.id, "iso.competence.create", row.id, { orgId });
  return NextResponse.json({ ok: true, id: row.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
