import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import { getSebiCci, getSebiMeasuredCci } from "@/lib/sebi/assessment";
import { bandKeyForIndex } from "@/lib/sebi/cci-filing";

export const dynamic = "force-dynamic";

const dateField = z.string().datetime().nullable().optional();

const schema = z.object({
  periodLabel: z.string().min(1).max(120).optional(),
  method: z.enum(["third_party", "self"]).optional(),
  status: z
    .enum(["planned", "assessed", "it_committee_approved", "submitted"])
    .optional(),
  reportingAuthority: z
    .enum(["stock_exchanges_depositories", "basl", "sebi"])
    .optional(),
  indexValue: z.number().min(0).max(100).nullable().optional(),
  // Pull the org's current computed CCI index instead of typing it.
  snapshotIndex: z.boolean().optional(),
  assessedAt: dateField,
  itCommitteeApprovedAt: dateField,
  submittedAt: dateField,
  notes: z.string().max(8000).nullable().optional(),
});

function toDate(v: string | null | undefined): Date | null | undefined {
  if (v === undefined) return undefined;
  return v === null ? null : new Date(v);
}

/** Update a CCI filing (status, dates, index snapshot, notes). */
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

  const existing = await prisma.sebiCciFiling.findFirst({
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

  // Resolve the index: an explicit value, a live snapshot, or unchanged. The
  // snapshot prefers the measured Annexure-K workbook (#295), falling back to
  // the indicative CCI derived from assessment status.
  let indexValue: number | null | undefined = d.indexValue;
  if (d.snapshotIndex) {
    const measured = await getSebiMeasuredCci(orgId);
    if (measured) {
      indexValue = measured.index;
    } else {
      const cci = await getSebiCci(orgId);
      if (!cci) {
        return NextResponse.json(
          {
            error:
              "No CCI data to snapshot — fill the workbook or run the assessment.",
          },
          { status: 422 },
        );
      }
      indexValue = cci.overall.index;
    }
  }

  const band =
    indexValue !== undefined ? bandKeyForIndex(indexValue) : undefined;

  await prisma.sebiCciFiling.update({
    where: { id },
    data: {
      ...(d.periodLabel !== undefined ? { periodLabel: d.periodLabel } : {}),
      ...(d.method !== undefined ? { method: d.method } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.reportingAuthority !== undefined
        ? { reportingAuthority: d.reportingAuthority }
        : {}),
      ...(indexValue !== undefined ? { indexValue } : {}),
      ...(band !== undefined ? { band } : {}),
      ...(d.assessedAt !== undefined
        ? { assessedAt: toDate(d.assessedAt) }
        : {}),
      ...(d.itCommitteeApprovedAt !== undefined
        ? { itCommitteeApprovedAt: toDate(d.itCommitteeApprovedAt) }
        : {}),
      ...(d.submittedAt !== undefined
        ? { submittedAt: toDate(d.submittedAt) }
        : {}),
      ...(d.notes !== undefined ? { notes: d.notes } : {}),
    },
  });

  await writeAudit(user.id, "sebi.ccifiling.update", id, { orgId });
  return NextResponse.json({ ok: true, indexValue, band });
}

/** Delete a CCI filing (tenant-scoped, audited). */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;

  const existing = await prisma.sebiCciFiling.findFirst({
    where: { id, orgId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.sebiCciFiling.delete({ where: { id } });
  await writeAudit(user.id, "sebi.ccifiling.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
