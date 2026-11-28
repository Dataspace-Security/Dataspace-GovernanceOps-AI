import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  SUPPLIER_TIERS,
  SUPPLIER_DATA_ACCESS,
  SUPPLIER_CADENCES,
  SUPPLIER_STATUSES,
} from "@/lib/iso/suppliers";
import { writeAudit } from "@/lib/audit";

const patchSchema = z.object({
  name: z.string().trim().min(1).max(300).optional(),
  service: z.string().trim().max(300).optional().nullable(),
  tier: z.enum(SUPPLIER_TIERS).optional(),
  dataAccess: z.enum(SUPPLIER_DATA_ACCESS).optional(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  agreementInPlace: z.boolean().optional(),
  reviewCadence: z.enum(SUPPLIER_CADENCES).optional(),
  controlCodes: z.array(z.string().max(16)).max(93).optional(),
  status: z.enum(SUPPLIER_STATUSES).optional(),
  notes: z.string().trim().max(2000).optional().nullable(),
  /** Convenience: stamp the 5.22 review as performed now (server-side date). */
  markReviewed: z.boolean().optional(),
});

async function ownsSupplier(orgId: string, id: string) {
  const r = await prisma.isoSupplier.findUnique({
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
  if (!(await ownsSupplier(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  await prisma.isoSupplier.update({
    where: { id, orgId },
    data: {
      ...(d.name !== undefined ? { name: d.name } : {}),
      ...(d.service !== undefined ? { service: d.service || null } : {}),
      ...(d.tier !== undefined ? { tier: d.tier } : {}),
      ...(d.dataAccess !== undefined ? { dataAccess: d.dataAccess } : {}),
      ...(d.ownerRole !== undefined ? { ownerRole: d.ownerRole || null } : {}),
      ...(d.agreementInPlace !== undefined
        ? { agreementInPlace: d.agreementInPlace }
        : {}),
      ...(d.reviewCadence !== undefined
        ? { reviewCadence: d.reviewCadence }
        : {}),
      ...(d.controlCodes !== undefined ? { controlCodes: d.controlCodes } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
      ...(d.markReviewed ? { lastReviewedAt: new Date() } : {}),
    },
  });
  await writeAudit(user.id, "iso.supplier.update", id, { orgId });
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
  if (!(await ownsSupplier(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoSupplier.delete({ where: { id, orgId } });
  await writeAudit(user.id, "iso.supplier.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
