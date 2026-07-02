import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireGovernance } from "@/lib/compliance/governanceGate";

async function owned(assessmentId: string, orgId: string) {
  return prisma.assessment.findFirst({
    where: { id: assessmentId, orgId },
    select: { id: true },
  });
}

const sourceSchema = z.object({
  kind: z.literal("source"),
  type: z.string().max(60),
  name: z.string().min(1).max(160),
  dataCategories: z.array(z.string().max(80)).max(20).default([]),
});
const storageSchema = z.object({
  kind: z.literal("storage"),
  type: z.string().max(60),
  name: z.string().min(1).max(160),
  location: z.string().max(120).optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const { id } = await params;
  if (!(await owned(id, g.orgId)))
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  const [sources, storage] = await Promise.all([
    prisma.dataFlowSource.findMany({ where: { assessmentId: id } }),
    prisma.dataFlowStorage.findMany({ where: { assessmentId: id } }),
  ]);
  return NextResponse.json({ sources, storage });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const { id } = await params;
  if (!(await owned(id, g.orgId)))
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await req.json().catch(() => ({}));

  if (body?.kind === "source") {
    const p = sourceSchema.safeParse(body);
    if (!p.success)
      return NextResponse.json({ error: "Invalid" }, { status: 422 });
    const source = await prisma.dataFlowSource.create({
      data: {
        assessmentId: id,
        type: p.data.type,
        name: p.data.name,
        dataCategories: p.data.dataCategories,
      },
    });
    return NextResponse.json({ source });
  }
  if (body?.kind === "storage") {
    const p = storageSchema.safeParse(body);
    if (!p.success)
      return NextResponse.json({ error: "Invalid" }, { status: 422 });
    const storage = await prisma.dataFlowStorage.create({
      data: {
        assessmentId: id,
        type: p.data.type,
        name: p.data.name,
        location: p.data.location ?? null,
      },
    });
    return NextResponse.json({ storage });
  }
  return NextResponse.json({ error: "Invalid kind" }, { status: 422 });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const { id } = await params;
  if (!(await owned(id, g.orgId)))
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  const url = new URL(req.url);
  const kind = url.searchParams.get("kind");
  const rowId = url.searchParams.get("rowId");
  if (!rowId)
    return NextResponse.json({ error: "rowId required" }, { status: 422 });
  if (kind === "source") {
    await prisma.dataFlowSource.deleteMany({
      where: { id: rowId, assessmentId: id },
    });
  } else if (kind === "storage") {
    await prisma.dataFlowStorage.deleteMany({
      where: { id: rowId, assessmentId: id },
    });
  } else {
    return NextResponse.json({ error: "Invalid kind" }, { status: 422 });
  }
  return NextResponse.json({ ok: true });
}
