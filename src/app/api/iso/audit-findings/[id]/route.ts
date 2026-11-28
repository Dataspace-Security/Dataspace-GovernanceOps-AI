import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_FINDING_STATUSES } from "@/lib/iso/audit";
import { writeAudit } from "@/lib/audit";

const patchSchema = z.object({
  status: z.enum(ISO_FINDING_STATUSES).optional(),
  correction: z.string().trim().max(2000).optional().nullable(),
  rootCause: z.string().trim().max(2000).optional().nullable(),
  action: z.string().trim().max(2000).optional().nullable(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  dueDate: z.string().trim().optional().nullable(),
});

async function ownFinding(orgId: string, id: string) {
  const f = await prisma.isoAuditFinding.findUnique({
    where: { id },
    select: { audit: { select: { orgId: true } } },
  });
  return !!f && f.audit.orgId === orgId;
}

/** Update a finding's CAPA fields / status. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  if (!(await ownFinding(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  await prisma.isoAuditFinding.update({
    where: { id },
    data: {
      ...(d.status !== undefined
        ? {
            status: d.status,
            verifiedAt: d.status === "verified" ? new Date() : null,
          }
        : {}),
      ...(d.correction !== undefined
        ? { correction: d.correction || null }
        : {}),
      ...(d.rootCause !== undefined ? { rootCause: d.rootCause || null } : {}),
      ...(d.action !== undefined ? { action: d.action || null } : {}),
      ...(d.ownerRole !== undefined ? { ownerRole: d.ownerRole || null } : {}),
      ...(d.dueDate !== undefined
        ? { dueDate: d.dueDate ? new Date(d.dueDate) : null }
        : {}),
    },
  });
  await writeAudit(user.id, "iso.audit.finding.update", id, { orgId });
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
  if (!(await ownFinding(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoAuditFinding.delete({ where: { id } });
  await writeAudit(user.id, "iso.audit.finding.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
