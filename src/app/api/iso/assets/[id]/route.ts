import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_ASSET_TYPES, ISO_ASSET_CLASSIFICATIONS } from "@/lib/iso/assets";
import { writeAudit } from "@/lib/audit";

const patchSchema = z.object({
  name: z.string().trim().min(1).max(300).optional(),
  assetType: z.enum(ISO_ASSET_TYPES).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  classification: z.enum(ISO_ASSET_CLASSIFICATIONS).optional(),
  location: z.string().trim().max(300).optional().nullable(),
  controlCodes: z.array(z.string().max(16)).max(93).optional(),
  status: z.enum(["active", "retired"]).optional(),
});

async function ownsAsset(orgId: string, id: string) {
  const r = await prisma.isoAsset.findUnique({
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
  if (!(await ownsAsset(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  await prisma.isoAsset.update({
    where: { id, orgId },
    data: {
      ...(d.name !== undefined ? { name: d.name } : {}),
      ...(d.assetType !== undefined ? { assetType: d.assetType } : {}),
      ...(d.description !== undefined
        ? { description: d.description || null }
        : {}),
      ...(d.ownerRole !== undefined ? { ownerRole: d.ownerRole || null } : {}),
      ...(d.classification !== undefined
        ? { classification: d.classification }
        : {}),
      ...(d.location !== undefined ? { location: d.location || null } : {}),
      ...(d.controlCodes !== undefined ? { controlCodes: d.controlCodes } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
    },
  });
  await writeAudit(user.id, "iso.asset.update", id, { orgId });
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
  if (!(await ownsAsset(orgId, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.isoAsset.delete({ where: { id, orgId } });
  await writeAudit(user.id, "iso.asset.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
