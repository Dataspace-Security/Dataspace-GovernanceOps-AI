import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_TREATMENTS, ISO_RISK_STATUSES } from "@/lib/iso/risk";
import { writeAudit } from "@/lib/audit";

const patchSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  asset: z.string().trim().max(200).optional().nullable(),
  likelihood: z.number().int().min(1).max(5).optional(),
  impact: z.number().int().min(1).max(5).optional(),
  treatment: z.enum(ISO_TREATMENTS).optional(),
  controlCodes: z.array(z.string().max(16)).max(93).optional(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  status: z.enum(ISO_RISK_STATUSES).optional(),
  residualLikelihood: z.number().int().min(1).max(5).optional().nullable(),
  residualImpact: z.number().int().min(1).max(5).optional().nullable(),
  /** true = risk owner accepts the residual risk; false = revoke acceptance. */
  accepted: z.boolean().optional(),
});

async function loadRisk(orgId: string, id: string) {
  const r = await prisma.isoRiskItem.findUnique({
    where: { id },
    select: {
      orgId: true,
      residualLikelihood: true,
      residualImpact: true,
      acceptedBy: true,
    },
  });
  return r && r.orgId === orgId ? r : null;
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
  const existing = await loadRisk(orgId, id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  // The residual after this patch is applied (patch value if present, else the
  // stored value). A residual is "recorded" only when both L and I are set.
  const resL =
    d.residualLikelihood !== undefined
      ? d.residualLikelihood
      : existing.residualLikelihood;
  const resI =
    d.residualImpact !== undefined ? d.residualImpact : existing.residualImpact;
  const residualRecorded = resL != null && resI != null;
  // Acceptance is recorded server-side (who + when) so it can't be spoofed by
  // the client. A residual can only be accepted once it's quantified (clause
  // 6.1.3 f / 8.3); accepting an unrecorded residual is meaningless and would
  // otherwise pass the Stage 2 gate falsely.
  let acceptance: {
    acceptedBy?: string | null;
    acceptedAt?: Date | null;
  } = {};
  if (d.accepted === true) {
    if (!residualRecorded) {
      return NextResponse.json(
        { error: "Record residual likelihood × impact before accepting." },
        { status: 422 },
      );
    }
    acceptance = {
      acceptedBy: user.name ?? user.email ?? "Risk owner",
      acceptedAt: new Date(),
    };
  } else if (d.accepted === false) {
    acceptance = { acceptedBy: null, acceptedAt: null };
  } else if (!residualRecorded && existing.acceptedBy) {
    // Residual was cleared on an already-accepted risk → its acceptance no
    // longer means anything, so revoke it to keep the gate honest.
    acceptance = { acceptedBy: null, acceptedAt: null };
  }
  await prisma.isoRiskItem.update({
    where: { id, orgId },
    data: {
      ...(d.title !== undefined ? { title: d.title } : {}),
      ...(d.asset !== undefined ? { asset: d.asset || null } : {}),
      ...(d.likelihood !== undefined ? { likelihood: d.likelihood } : {}),
      ...(d.impact !== undefined ? { impact: d.impact } : {}),
      ...(d.treatment !== undefined ? { treatment: d.treatment } : {}),
      ...(d.controlCodes !== undefined ? { controlCodes: d.controlCodes } : {}),
      ...(d.ownerRole !== undefined ? { ownerRole: d.ownerRole || null } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.residualLikelihood !== undefined
        ? { residualLikelihood: d.residualLikelihood }
        : {}),
      ...(d.residualImpact !== undefined
        ? { residualImpact: d.residualImpact }
        : {}),
      ...acceptance,
    },
  });
  await writeAudit(user.id, "iso.risk.update", id, {
    orgId,
    ...(d.accepted !== undefined ? { accepted: d.accepted } : {}),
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
  if (!(await loadRisk(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoRiskItem.delete({ where: { id, orgId } });
  await writeAudit(user.id, "iso.risk.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
