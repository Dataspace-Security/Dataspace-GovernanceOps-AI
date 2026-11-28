import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_ASSET_TYPES, ISO_ASSET_CLASSIFICATIONS } from "@/lib/iso/assets";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  name: z.string().trim().min(1).max(300),
  assetType: z.enum(ISO_ASSET_TYPES).default("information"),
  description: z.string().trim().max(2000).optional().nullable(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  classification: z.enum(ISO_ASSET_CLASSIFICATIONS).default("internal"),
  location: z.string().trim().max(300).optional().nullable(),
  controlCodes: z.array(z.string().max(16)).max(93).default([]),
  status: z.enum(["active", "retired"]).default("active"),
});

export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  const asset = await prisma.isoAsset.create({
    data: {
      orgId,
      name: d.name,
      assetType: d.assetType,
      description: d.description || null,
      ownerRole: d.ownerRole || null,
      classification: d.classification,
      location: d.location || null,
      controlCodes: d.controlCodes,
      status: d.status,
    },
  });
  await writeAudit(user.id, "iso.asset.create", asset.id, { orgId });
  return NextResponse.json({ ok: true, id: asset.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
