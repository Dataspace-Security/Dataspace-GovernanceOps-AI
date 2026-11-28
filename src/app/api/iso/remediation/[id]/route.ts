import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  REMEDIATION_STATUSES,
  REMEDIATION_PRIORITIES,
} from "@/lib/iso/remediation";
import { writeAudit } from "@/lib/audit";

const patchSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  detail: z.string().trim().max(2000).optional().nullable(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  priority: z.enum(REMEDIATION_PRIORITIES).optional(),
  status: z.enum(REMEDIATION_STATUSES).optional(),
  dueDate: z.string().datetime().optional().nullable(),
});

async function ownsTask(orgId: string, id: string) {
  const r = await prisma.isoRemediationTask.findUnique({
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
  if (!(await ownsTask(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  await prisma.isoRemediationTask.update({
    where: { id, orgId },
    data: {
      ...(d.title !== undefined ? { title: d.title } : {}),
      ...(d.detail !== undefined ? { detail: d.detail || null } : {}),
      ...(d.ownerRole !== undefined ? { ownerRole: d.ownerRole || null } : {}),
      ...(d.priority !== undefined ? { priority: d.priority } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.dueDate !== undefined
        ? { dueDate: d.dueDate ? new Date(d.dueDate) : null }
        : {}),
    },
  });
  await writeAudit(user.id, "iso.remediation.update", id, { orgId });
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
  if (!(await ownsTask(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoRemediationTask.delete({ where: { id, orgId } });
  await writeAudit(user.id, "iso.remediation.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
