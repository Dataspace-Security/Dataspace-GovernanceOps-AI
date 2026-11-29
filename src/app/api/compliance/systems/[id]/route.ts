import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireGovernance } from "@/lib/compliance/governanceGate";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  name: z.string().min(1).max(200).optional(),
  owner: z.string().max(120).nullable().optional(),
  dataTypes: z.array(z.string().max(80)).max(20).optional(),
  criticality: z.enum(["low", "med", "high", "critical"]).optional(),
  hostingType: z.string().max(80).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const { id } = await params;
  const existing = await prisma.systemAsset.findFirst({
    where: { id, orgId: g.orgId },
    select: { id: true },
  });
  if (!existing)
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const system = await prisma.systemAsset.update({
    where: { id },
    data: parsed.data,
  });
  await writeAudit(g.user.id, "governance.system.update", id, {});
  return NextResponse.json({ system });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const { id } = await params;
  const existing = await prisma.systemAsset.findFirst({
    where: { id, orgId: g.orgId },
    select: { id: true },
  });
  if (!existing)
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  // AUTHZ-04: scope the delete by orgId so a forged id cannot delete another
  // org's resource even if the prior findFirst check were bypassed.
  const { count } = await prisma.systemAsset.deleteMany({
    where: { id, orgId: g.orgId },
  });
  if (count === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await writeAudit(g.user.id, "governance.system.delete", id, {});
  return NextResponse.json({ ok: true });
}
