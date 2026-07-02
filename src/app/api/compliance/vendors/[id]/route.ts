import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireGovernance } from "@/lib/compliance/governanceGate";
import { vendorRisk } from "@/lib/governance";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  name: z.string().min(1).max(200).optional(),
  type: z.string().max(60).nullable().optional(),
  processesPII: z.boolean().optional(),
  dpaSigned: z.boolean().optional(),
  securityAssessed: z.boolean().optional(),
  dataLocation: z.string().max(120).nullable().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const { id } = await params;
  const existing = await prisma.vendor.findFirst({
    where: { id, orgId: g.orgId },
  });
  if (!existing)
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const merged = { ...existing, ...parsed.data };
  const vendor = await prisma.vendor.update({
    where: { id },
    data: {
      ...parsed.data,
      riskRating: vendorRisk({
        processesPII: merged.processesPII,
        dpaSigned: merged.dpaSigned,
        securityAssessed: merged.securityAssessed,
        dataLocation: merged.dataLocation,
      }),
    },
  });
  await writeAudit(g.user.id, "governance.vendor.update", id, {});
  return NextResponse.json({ vendor });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const { id } = await params;
  const existing = await prisma.vendor.findFirst({
    where: { id, orgId: g.orgId },
    select: { id: true },
  });
  if (!existing)
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.vendor.delete({ where: { id } });
  await writeAudit(g.user.id, "governance.vendor.delete", id, {});
  return NextResponse.json({ ok: true });
}
