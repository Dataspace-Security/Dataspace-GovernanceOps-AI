import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_FINDING_TYPES } from "@/lib/iso/audit";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  type: z.enum(ISO_FINDING_TYPES).default("minor"),
  controlCode: z.string().trim().max(16).optional().nullable(),
  description: z.string().trim().min(1).max(2000),
});

/** Add a finding to an internal audit (org-owned). */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const audit = await prisma.isoAudit.findUnique({
    where: { id },
    select: { orgId: true },
  });
  if (!audit || audit.orgId !== orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  const finding = await prisma.isoAuditFinding.create({
    data: {
      auditId: id,
      type: d.type,
      controlCode: d.controlCode || null,
      description: d.description,
    },
  });
  await writeAudit(user.id, "iso.audit.finding.create", finding.id, { orgId });
  return NextResponse.json({ ok: true, id: finding.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
