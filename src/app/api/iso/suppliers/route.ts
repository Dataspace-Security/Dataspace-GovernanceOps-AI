import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  SUPPLIER_TIERS,
  SUPPLIER_DATA_ACCESS,
  SUPPLIER_CADENCES,
} from "@/lib/iso/suppliers";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  name: z.string().trim().min(1).max(300),
  service: z.string().trim().max(300).optional().nullable(),
  tier: z.enum(SUPPLIER_TIERS).default("medium"),
  dataAccess: z.enum(SUPPLIER_DATA_ACCESS).default("none"),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  agreementInPlace: z.boolean().default(false),
  reviewCadence: z.enum(SUPPLIER_CADENCES).default("annual"),
  controlCodes: z.array(z.string().max(16)).max(93).default([]),
  notes: z.string().trim().max(2000).optional().nullable(),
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
  const supplier = await prisma.isoSupplier.create({
    data: {
      orgId,
      name: d.name,
      service: d.service || null,
      tier: d.tier,
      dataAccess: d.dataAccess,
      ownerRole: d.ownerRole || null,
      agreementInPlace: d.agreementInPlace,
      reviewCadence: d.reviewCadence,
      controlCodes: d.controlCodes,
      notes: d.notes || null,
    },
  });
  await writeAudit(user.id, "iso.supplier.create", supplier.id, { orgId });
  return NextResponse.json({ ok: true, id: supplier.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
