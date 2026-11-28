import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import {
  CYBER_AUDIT_STATUS_ORDER,
  type CyberAuditStatus,
} from "@/lib/sebi/cyber-audit";

export const dynamic = "force-dynamic";

const countField = z.number().int().min(0).max(100000).optional();
const dateField = z.string().datetime().nullable().optional();

const schema = z.object({
  title: z.string().min(1).max(200).optional(),
  auditorName: z.string().max(200).nullable().optional(),
  periodOfAudit: z.string().max(120).nullable().optional(),
  status: z
    .enum(CYBER_AUDIT_STATUS_ORDER as [CyberAuditStatus, ...CyberAuditStatus[]])
    .optional(),
  criticalSystemsCovered: countField,
  criticalSystemsTotal: countField,
  nonCriticalSampled: countField,
  nonCriticalTotal: countField,
  completedAt: dateField,
  reportSubmittedAt: dateField,
  itCommitteeApprovedAt: dateField,
  followOnAuditAt: dateField,
  mdCeoDeclaredAt: dateField,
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

/** Update a cyber-audit engagement (status, coverage, timeline, observations). */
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

  const existing = await prisma.sebiCyberAudit.findFirst({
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

  const set = <K extends keyof typeof d>(k: K) =>
    d[k] !== undefined ? { [k]: d[k] } : {};
  const setDate = <K extends keyof typeof d>(k: K) =>
    d[k] !== undefined
      ? { [k]: toDate(d[k] as string | null | undefined) }
      : {};

  await prisma.sebiCyberAudit.update({
    where: { id },
    data: {
      ...set("title"),
      ...set("auditorName"),
      ...set("periodOfAudit"),
      ...set("status"),
      ...set("criticalSystemsCovered"),
      ...set("criticalSystemsTotal"),
      ...set("nonCriticalSampled"),
      ...set("nonCriticalTotal"),
      ...setDate("completedAt"),
      ...setDate("reportSubmittedAt"),
      ...setDate("itCommitteeApprovedAt"),
      ...setDate("followOnAuditAt"),
      ...setDate("mdCeoDeclaredAt"),
      ...set("identifiedCritical"),
      ...set("identifiedHigh"),
      ...set("identifiedMedium"),
      ...set("identifiedLow"),
      ...set("openCritical"),
      ...set("openHigh"),
      ...set("openMedium"),
      ...set("openLow"),
      ...set("notes"),
    },
  });

  await writeAudit(user.id, "sebi.cyberaudit.update", id, { orgId });
  return NextResponse.json({ ok: true });
}

/** Delete a cyber-audit engagement (tenant-scoped, audited). */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;

  const existing = await prisma.sebiCyberAudit.findFirst({
    where: { id, orgId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.sebiCyberAudit.delete({ where: { id } });
  await writeAudit(user.id, "sebi.cyberaudit.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
