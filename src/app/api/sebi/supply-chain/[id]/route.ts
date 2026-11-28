import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg } from "@/lib/compliance/tenant";
import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().min(1).max(200).optional(),
  kind: z.enum(["vendor", "software"]).optional(),
  critical: z.boolean().optional(),
  sbomObtained: z.boolean().optional(),
  sbomRef: z.string().max(2000).nullable().optional(),
  concentrationRisk: z.boolean().optional(),
  lastReviewedAt: z.string().datetime().nullable().optional(),
  notes: z.string().max(8000).nullable().optional(),
});

/** Update a supply-chain entry (SBOM status, concentration risk, review). */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return NextResponse.json(
      { error: "SEBI CSCRF is not part of your plan." },
      { status: 403 },
    );
  }

  const existing = await prisma.sebiSupplyChainEntry.findFirst({
    where: { id, orgId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 422 },
    );
  }
  const d = parsed.data;

  await prisma.sebiSupplyChainEntry.update({
    where: { id },
    data: {
      ...(d.name !== undefined ? { name: d.name } : {}),
      ...(d.kind !== undefined ? { kind: d.kind } : {}),
      ...(d.critical !== undefined ? { critical: d.critical } : {}),
      ...(d.sbomObtained !== undefined ? { sbomObtained: d.sbomObtained } : {}),
      ...(d.sbomRef !== undefined ? { sbomRef: d.sbomRef } : {}),
      ...(d.concentrationRisk !== undefined
        ? { concentrationRisk: d.concentrationRisk }
        : {}),
      ...(d.lastReviewedAt !== undefined
        ? {
            lastReviewedAt:
              d.lastReviewedAt === null ? null : new Date(d.lastReviewedAt),
          }
        : {}),
      ...(d.notes !== undefined ? { notes: d.notes } : {}),
    },
  });

  await writeAudit(user.id, "sebi.supplychain.update", id, { orgId });
  return NextResponse.json({ ok: true });
}

/** Delete a supply-chain entry (tenant-scoped, audited). */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;

  const existing = await prisma.sebiSupplyChainEntry.findFirst({
    where: { id, orgId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.sebiSupplyChainEntry.delete({ where: { id } });
  await writeAudit(user.id, "sebi.supplychain.delete", id, { orgId });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
