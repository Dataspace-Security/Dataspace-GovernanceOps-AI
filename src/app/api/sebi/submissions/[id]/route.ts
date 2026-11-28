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
  reportingAuthority: z
    .enum(["stock_exchanges_depositories", "basl", "sebi"])
    .optional(),
  status: z.enum(["pending", "submitted", "acknowledged"]).optional(),
  dueAt: dateField,
  submittedAt: dateField,
  acknowledgementRef: z.string().max(200).nullable().optional(),
  notes: z.string().max(8000).nullable().optional(),
});

function toDate(v: string | null | undefined): Date | null | undefined {
  if (v === undefined) return undefined;
  return v === null ? null : new Date(v);
}

/** Update a submission (status, dates, acknowledgement reference). */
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

  const existing = await prisma.sebiSubmission.findFirst({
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

  await prisma.sebiSubmission.update({
    where: { id },
    data: {
      ...(d.periodLabel !== undefined ? { periodLabel: d.periodLabel } : {}),
      ...(d.reportingAuthority !== undefined
        ? { reportingAuthority: d.reportingAuthority }
        : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.dueAt !== undefined ? { dueAt: toDate(d.dueAt) } : {}),
      ...(d.submittedAt !== undefined
        ? { submittedAt: toDate(d.submittedAt) }
        : {}),
      ...(d.acknowledgementRef !== undefined
        ? { acknowledgementRef: d.acknowledgementRef }
        : {}),
      ...(d.notes !== undefined ? { notes: d.notes } : {}),
    },
  });

  await writeAudit(user.id, "sebi.submission.update", id, { orgId });
  return NextResponse.json({ ok: true });
}

/** Delete a submission (tenant-scoped, audited). */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;

  const existing = await prisma.sebiSubmission.findFirst({
    where: { id, orgId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.sebiSubmission.delete({ where: { id } });
  await writeAudit(user.id, "sebi.submission.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
