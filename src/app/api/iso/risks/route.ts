import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_TREATMENTS } from "@/lib/iso/risk";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  title: z.string().trim().min(1).max(300),
  asset: z.string().trim().max(200).optional().nullable(),
  likelihood: z.number().int().min(1).max(5),
  impact: z.number().int().min(1).max(5),
  treatment: z.enum(ISO_TREATMENTS).default("mitigate"),
  controlCodes: z.array(z.string().max(16)).max(93).default([]),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  residualLikelihood: z.number().int().min(1).max(5).optional().nullable(),
  residualImpact: z.number().int().min(1).max(5).optional().nullable(),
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
  const risk = await prisma.isoRiskItem.create({
    data: {
      orgId,
      title: d.title,
      asset: d.asset || null,
      likelihood: d.likelihood,
      impact: d.impact,
      treatment: d.treatment,
      controlCodes: d.controlCodes,
      ownerRole: d.ownerRole || null,
      residualLikelihood: d.residualLikelihood ?? null,
      residualImpact: d.residualImpact ?? null,
    },
  });
  await writeAudit(user.id, "iso.risk.create", risk.id, { orgId });
  return NextResponse.json({ ok: true, id: risk.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
