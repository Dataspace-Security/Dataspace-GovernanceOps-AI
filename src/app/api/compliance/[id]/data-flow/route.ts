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
const linkSchema = z.object({
  kind: z.literal("link"),
  sourceId: z.string().min(1),
  storageId: z.string().min(1),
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

  // Stable ordering: sources/storage drive node colors and positions in the
  // flow diagram, so a fixed order keeps them from reshuffling between fetches.
  const [sources, storage, links] = await Promise.all([
    prisma.dataFlowSource.findMany({
      where: { assessmentId: id },
      orderBy: { id: "asc" },
    }),
    prisma.dataFlowStorage.findMany({
      where: { assessmentId: id },
      orderBy: { id: "asc" },
    }),
    prisma.dataFlowLink.findMany({
      where: {
        source: { assessmentId: id },
      },
      include: { source: true, storage: true },
      orderBy: { id: "asc" },
    }),
  ]);

  return NextResponse.json({ sources, storage, links });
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
    // A new source starts UNLINKED. Each link is a factual data-flow claim
    // for the RoPA, so the user maps real flows deliberately — the tool never
    // fabricates connections.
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
    // A new storage starts UNLINKED — see the source handler above.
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
  if (body?.kind === "link") {
    const p = linkSchema.safeParse(body);
    if (!p.success)
      return NextResponse.json({ error: "Invalid" }, { status: 422 });
    // Verify both belong to this assessment
    const [src, stg] = await Promise.all([
      prisma.dataFlowSource.findFirst({
        where: { id: p.data.sourceId, assessmentId: id },
        select: { id: true },
      }),
      prisma.dataFlowStorage.findFirst({
        where: { id: p.data.storageId, assessmentId: id },
        select: { id: true },
      }),
    ]);
    if (!src || !stg)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const link = await prisma.dataFlowLink.create({
      data: {
        sourceId: p.data.sourceId,
        storageId: p.data.storageId,
      },
    });
    return NextResponse.json({ link });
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
    await prisma.dataFlowSource.delete({
      where: { id: rowId },
    });
  } else if (kind === "storage") {
    await prisma.dataFlowStorage.delete({
      where: { id: rowId },
    });
  } else if (kind === "link") {
    await prisma.dataFlowLink.delete({
      where: { id: rowId },
    });
  } else {
    return NextResponse.json({ error: "Invalid kind" }, { status: 422 });
  }
  return NextResponse.json({ ok: true });
}
