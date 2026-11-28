import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import {
  VAPT_SCOPE_TYPES,
  VAPT_STATUS_ORDER,
  type VaptStatus,
} from "@/lib/sebi/vapt";

export const dynamic = "force-dynamic";

const countField = z.number().int().min(0).max(100000).optional();
const dateField = z.string().datetime().nullable().optional();

const schema = z.object({
  title: z.string().min(1).max(200).optional(),
  auditorName: z.string().max(200).nullable().optional(),
  periodOfAudit: z.string().max(120).nullable().optional(),
  scopeTypes: z.array(z.enum(VAPT_SCOPE_TYPES)).optional(),
  status: z.enum(VAPT_STATUS_ORDER as [VaptStatus, ...VaptStatus[]]).optional(),
  completedAt: dateField,
  reportSubmittedAt: dateField,
  itCommitteeApprovedAt: dateField,
  revalidatedAt: dateField,
  identifiedCritical: countField,
  identifiedHigh: countField,
  identifiedMedium: countField,
  identifiedLow: countField,
  openCritical: countField,
  openHigh: countField,
  openMedium: countField,
  openLow: countField,
  notes: z.string().max(8000).nullable().optional(),
});

function toDate(v: string | null | undefined): Date | null | undefined {
  if (v === undefined) return undefined;
  return v === null ? null : new Date(v);
}

/** Update a VAPT engagement (status, timeline dates, findings counts). */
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

  const existing = await prisma.sebiVaptEngagement.findFirst({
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

  await prisma.sebiVaptEngagement.update({
    where: { id },
    data: {
      ...(d.title !== undefined ? { title: d.title } : {}),
      ...(d.auditorName !== undefined ? { auditorName: d.auditorName } : {}),
      ...(d.periodOfAudit !== undefined
        ? { periodOfAudit: d.periodOfAudit }
        : {}),
      ...(d.scopeTypes !== undefined ? { scopeTypes: d.scopeTypes } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.completedAt !== undefined
        ? { completedAt: toDate(d.completedAt) }
        : {}),
      ...(d.reportSubmittedAt !== undefined
        ? { reportSubmittedAt: toDate(d.reportSubmittedAt) }
        : {}),
      ...(d.itCommitteeApprovedAt !== undefined
        ? { itCommitteeApprovedAt: toDate(d.itCommitteeApprovedAt) }
        : {}),
      ...(d.revalidatedAt !== undefined
        ? { revalidatedAt: toDate(d.revalidatedAt) }
        : {}),
      ...(d.identifiedCritical !== undefined
        ? { identifiedCritical: d.identifiedCritical }
        : {}),
      ...(d.identifiedHigh !== undefined
        ? { identifiedHigh: d.identifiedHigh }
        : {}),
      ...(d.identifiedMedium !== undefined
        ? { identifiedMedium: d.identifiedMedium }
        : {}),
      ...(d.identifiedLow !== undefined
        ? { identifiedLow: d.identifiedLow }
        : {}),
      ...(d.openCritical !== undefined ? { openCritical: d.openCritical } : {}),
      ...(d.openHigh !== undefined ? { openHigh: d.openHigh } : {}),
      ...(d.openMedium !== undefined ? { openMedium: d.openMedium } : {}),
      ...(d.openLow !== undefined ? { openLow: d.openLow } : {}),
      ...(d.notes !== undefined ? { notes: d.notes } : {}),
    },
  });

  await writeAudit(user.id, "sebi.vapt.update", id, { orgId });
  return NextResponse.json({ ok: true });
}

/** Delete a VAPT engagement (tenant-scoped, audited). */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;

  const existing = await prisma.sebiVaptEngagement.findFirst({
    where: { id, orgId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.sebiVaptEngagement.delete({ where: { id } });
  await writeAudit(user.id, "sebi.vapt.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
