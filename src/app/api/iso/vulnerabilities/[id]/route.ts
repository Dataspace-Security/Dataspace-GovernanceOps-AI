import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  VULN_CATEGORIES,
  VULN_SEVERITIES,
  VULN_SOURCES,
  VULN_STATUSES,
} from "@/lib/iso/vulnerability";
import { writeAudit } from "@/lib/audit";

const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => {
    const d = new Date(`${s}T00:00:00.000Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, "Invalid calendar date");

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  category: z.enum(VULN_CATEGORIES).optional(),
  severity: z.enum(VULN_SEVERITIES).optional(),
  source: z.enum(VULN_SOURCES).optional(),
  reference: z.string().trim().max(200).optional().nullable(),
  affectedAsset: z.string().trim().max(200).optional().nullable(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  status: z.enum(VULN_STATUSES).optional(),
  dueDate: dateStr.optional().nullable(),
  controlCodes: z.array(z.string().trim().min(1).max(20)).max(50).optional(),
  notes: z.string().trim().max(4000).optional().nullable(),
});

async function ownsVuln(orgId: string, id: string) {
  const r = await prisma.isoVulnerability.findUnique({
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
  if (!(await ownsVuln(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  // resolvedAt is stamped server-side when status moves to/away from resolved.
  const resolved =
    d.status === undefined
      ? {}
      : d.status === "resolved"
        ? { resolvedAt: new Date() }
        : { resolvedAt: null };
  await prisma.isoVulnerability.update({
    where: { id, orgId },
    data: {
      ...(d.title !== undefined ? { title: d.title } : {}),
      ...(d.category !== undefined ? { category: d.category } : {}),
      ...(d.severity !== undefined ? { severity: d.severity } : {}),
      ...(d.source !== undefined ? { source: d.source } : {}),
      ...(d.reference !== undefined ? { reference: d.reference || null } : {}),
      ...(d.affectedAsset !== undefined
        ? { affectedAsset: d.affectedAsset || null }
        : {}),
      ...(d.ownerRole !== undefined ? { ownerRole: d.ownerRole || null } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.dueDate !== undefined
        ? {
            dueDate: d.dueDate ? new Date(`${d.dueDate}T00:00:00.000Z`) : null,
          }
        : {}),
      ...(d.controlCodes !== undefined ? { controlCodes: d.controlCodes } : {}),
      ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
      ...resolved,
    },
  });
  await writeAudit(user.id, "iso.vulnerability.update", id, { orgId });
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
  if (!(await ownsVuln(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoVulnerability.delete({ where: { id, orgId } });
  await writeAudit(user.id, "iso.vulnerability.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
