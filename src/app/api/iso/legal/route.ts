import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_LEGAL_TYPES, ISO_LEGAL_STATUSES } from "@/lib/iso/legal";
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
  title: z.string().trim().min(1).max(300),
  requirementType: z.enum(ISO_LEGAL_TYPES).default("statutory"),
  jurisdiction: z.string().trim().max(120).optional().nullable(),
  reference: z.string().trim().max(500).optional().nullable(),
  obligationSummary: z.string().trim().min(1).max(4000),
  howAddressed: z.string().trim().max(4000).optional().nullable(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  status: z.enum(ISO_LEGAL_STATUSES).default("identified"),
  controlCodes: z.array(z.string().max(16)).max(93).default([]),
  nextReviewDate: dateStr.optional().nullable(),
});

/**
 * Legal & regulatory requirements register (Annex A 5.31). Gated to iso_27001;
 * org-scoped; audited. POST creates a requirement.
 */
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
  const row = await prisma.isoLegalRequirement.create({
    data: {
      orgId,
      title: d.title,
      requirementType: d.requirementType,
      jurisdiction: d.jurisdiction || null,
      reference: d.reference || null,
      obligationSummary: d.obligationSummary,
      howAddressed: d.howAddressed || null,
      ownerRole: d.ownerRole || null,
      status: d.status,
      controlCodes: d.controlCodes,
      nextReviewDate: d.nextReviewDate
        ? new Date(`${d.nextReviewDate}T00:00:00.000Z`)
        : null,
    },
  });
  await writeAudit(user.id, "iso.legal.create", row.id, { orgId });
  return NextResponse.json({ ok: true, id: row.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
