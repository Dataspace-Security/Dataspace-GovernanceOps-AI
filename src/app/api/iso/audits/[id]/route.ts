import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_AUDIT_STATUSES } from "@/lib/iso/audit";
import { writeAudit } from "@/lib/audit";

const patchSchema = z.object({
  status: z.enum(ISO_AUDIT_STATUSES).optional(),
  auditorName: z.string().trim().max(200).optional().nullable(),
  scheduledDate: z.string().trim().optional().nullable(),
});

async function ownAudit(orgId: string, id: string) {
  const a = await prisma.isoAudit.findUnique({
    where: { id },
    select: { orgId: true },
  });
  return !!a && a.orgId === orgId;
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
  if (!(await ownAudit(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  await prisma.isoAudit.update({
    where: { id },
    data: {
      ...(d.status !== undefined
        ? {
            status: d.status,
            closedAt: d.status === "closed" ? new Date() : null,
          }
        : {}),
      ...(d.auditorName !== undefined
        ? { auditorName: d.auditorName || null }
        : {}),
      ...(d.scheduledDate !== undefined
        ? { scheduledDate: d.scheduledDate ? new Date(d.scheduledDate) : null }
        : {}),
    },
  });
  await writeAudit(user.id, "iso.audit.update", id, { orgId });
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
  if (!(await ownAudit(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoAudit.delete({ where: { id } });
  await writeAudit(user.id, "iso.audit.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
