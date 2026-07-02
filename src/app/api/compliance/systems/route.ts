import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireGovernance } from "@/lib/compliance/governanceGate";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  name: z.string().min(1).max(200),
  owner: z.string().max(120).optional(),
  dataTypes: z.array(z.string().max(80)).max(20).default([]),
  criticality: z.enum(["low", "med", "high", "critical"]).default("med"),
  hostingType: z.string().max(80).optional(),
  notes: z.string().max(2000).optional(),
});

export async function GET() {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const systems = await prisma.systemAsset.findMany({
    where: { orgId: g.orgId },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ systems });
}

export async function POST(req: Request) {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const d = parsed.data;
  const system = await prisma.systemAsset.create({
    data: {
      orgId: g.orgId,
      name: d.name,
      owner: d.owner ?? null,
      dataTypes: d.dataTypes,
      criticality: d.criticality,
      hostingType: d.hostingType ?? null,
      notes: d.notes ?? null,
    },
  });
  await writeAudit(g.user.id, "governance.system.create", system.id, {
    orgId: g.orgId,
  });
  return NextResponse.json({ system });
}
