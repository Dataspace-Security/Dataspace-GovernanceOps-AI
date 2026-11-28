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

const patchSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  requirementType: z.enum(ISO_LEGAL_TYPES).optional(),
  jurisdiction: z.string().trim().max(120).optional().nullable(),
  reference: z.string().trim().max(500).optional().nullable(),
  obligationSummary: z.string().trim().min(1).max(4000).optional(),
  howAddressed: z.string().trim().max(4000).optional().nullable(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  status: z.enum(ISO_LEGAL_STATUSES).optional(),
  controlCodes: z.array(z.string().max(16)).max(93).optional(),
  nextReviewDate: dateStr.optional().nullable(),
  /** true = stamp a 5.31 currency review now; false = clear it. */
  reviewed: z.boolean().optional(),
});

async function ownsLegal(orgId: string, id: string) {
  const r = await prisma.isoLegalRequirement.findUnique({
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
  if (!(await ownsLegal(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  // The review timestamp is recorded server-side so it reflects when the
  // currency review actually happened (5.31); `reviewed: false` clears it.
  const review =
    d.reviewed === undefined
      ? {}
      : d.reviewed
        ? { lastReviewedAt: new Date() }
        : { lastReviewedAt: null };
  await prisma.isoLegalRequirement.update({
    where: { id, orgId },
    data: {
      ...(d.title !== undefined ? { title: d.title } : {}),
      ...(d.requirementType !== undefined
        ? { requirementType: d.requirementType }
        : {}),
      ...(d.jurisdiction !== undefined
        ? { jurisdiction: d.jurisdiction || null }
        : {}),
      ...(d.reference !== undefined ? { reference: d.reference || null } : {}),
      ...(d.obligationSummary !== undefined
        ? { obligationSummary: d.obligationSummary }
        : {}),
      ...(d.howAddressed !== undefined
        ? { howAddressed: d.howAddressed || null }
        : {}),
      ...(d.ownerRole !== undefined ? { ownerRole: d.ownerRole || null } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.controlCodes !== undefined ? { controlCodes: d.controlCodes } : {}),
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
  await writeAudit(user.id, "iso.legal.update", id, {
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
  if (!(await ownsLegal(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoLegalRequirement.delete({ where: { id, orgId } });
  await writeAudit(user.id, "iso.legal.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
