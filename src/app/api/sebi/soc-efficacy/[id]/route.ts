import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const dateField = z.string().datetime().nullable().optional();

const schema = z.object({
  periodLabel: z.string().min(1).max(120).optional(),
  socType: z.enum(["in_house", "market", "hybrid"]).optional(),
  status: z.enum(["planned", "reviewed", "submitted"]).optional(),
  efficacyPercent: z.number().min(0).max(100).nullable().optional(),
  reviewedAt: dateField,
  submittedAt: dateField,
  reportRef: z.string().max(2000).nullable().optional(),
  notes: z.string().max(8000).nullable().optional(),
});

function toDate(v: string | null | undefined): Date | null | undefined {
  if (v === undefined) return undefined;
  return v === null ? null : new Date(v);
}

/** Update a SOC efficacy review (status, efficacy, dates, report). */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return NextResponse.json(
      { error: "SEBI CSCRF is not part of your plan." },
      { status: 403 },
    );
  }

  const existing = await prisma.sebiSocEfficacyReview.findFirst({
    where: { id, orgId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 422 },
    );
  }
  const d = parsed.data;

  await prisma.sebiSocEfficacyReview.update({
    where: { id },
    data: {
      ...(d.periodLabel !== undefined ? { periodLabel: d.periodLabel } : {}),
      ...(d.socType !== undefined ? { socType: d.socType } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.efficacyPercent !== undefined
        ? { efficacyPercent: d.efficacyPercent }
        : {}),
      ...(d.reviewedAt !== undefined
        ? { reviewedAt: toDate(d.reviewedAt) }
        : {}),
      ...(d.submittedAt !== undefined
        ? { submittedAt: toDate(d.submittedAt) }
        : {}),
      ...(d.reportRef !== undefined ? { reportRef: d.reportRef } : {}),
      ...(d.notes !== undefined ? { notes: d.notes } : {}),
    },
  });

  await writeAudit(user.id, "sebi.soc_efficacy.update", id, { orgId });
  return NextResponse.json({ ok: true });
}

/** Delete a SOC efficacy review (tenant-scoped, audited). */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;

  const existing = await prisma.sebiSocEfficacyReview.findFirst({
    where: { id, orgId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.sebiSocEfficacyReview.delete({ where: { id } });
  await writeAudit(user.id, "sebi.soc_efficacy.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
