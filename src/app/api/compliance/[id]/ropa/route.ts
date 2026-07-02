import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireGovernance } from "@/lib/compliance/governanceGate";
import { writeAudit } from "@/lib/audit";

async function owned(assessmentId: string, orgId: string) {
  return prisma.assessment.findFirst({
    where: { id: assessmentId, orgId },
    include: { scope: true },
  });
}

const rowSchema = z.object({
  department: z.string().min(1).max(120),
  dataCategories: z.array(z.string().max(80)).max(20).default([]),
  purpose: z.string().max(600).default(""),
  legalBasis: z.string().max(120).optional(),
  retention: z.string().max(120).optional(),
  recipients: z.array(z.string().max(120)).max(20).default([]),
  crossBorder: z.boolean().default(false),
  owner: z.string().max(120).optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const { id } = await params;
  const a = await owned(id, g.orgId);
  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const entries = await prisma.ropaEntry.findMany({
    where: { assessmentId: id },
    orderBy: { department: "asc" },
  });
  return NextResponse.json({ entries });
}

/** Create a row, or `{ generate: true }` to seed rows from the assessment scope. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const { id } = await params;
  const a = await owned(id, g.orgId);
  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await req.json().catch(() => ({}));

  if (body?.generate) {
    const depts = a.scope?.departments?.length
      ? a.scope.departments
      : ["Organisation-wide"];
    const cats = a.scope?.dataCategories ?? [];
    const existing = new Set(
      (
        await prisma.ropaEntry.findMany({
          where: { assessmentId: id },
          select: { department: true },
        })
      ).map((r) => r.department),
    );
    const toCreate = depts.filter((d) => !existing.has(d));
    await prisma.ropaEntry.createMany({
      data: toCreate.map((department) => ({
        assessmentId: id,
        department,
        dataCategories: cats,
        purpose: "Business operations and service delivery",
        legalBasis: "Consent (s.6) / Legitimate use (s.7)",
        retention: "As per retention schedule",
        recipients: [],
        crossBorder: false,
      })),
    });
    await writeAudit(g.user.id, "governance.ropa.generate", id, {
      created: toCreate.length,
    });
    return NextResponse.json({ created: toCreate.length });
  }

  const parsed = rowSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const entry = await prisma.ropaEntry.create({
    data: {
      assessmentId: id,
      ...parsed.data,
      legalBasis: parsed.data.legalBasis ?? null,
      retention: parsed.data.retention ?? null,
      owner: parsed.data.owner ?? null,
    },
  });
  return NextResponse.json({ entry });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const { id } = await params;
  const a = await owned(id, g.orgId);
  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const entryId = z.string().safeParse(body?.entryId);
  if (!entryId.success) {
    return NextResponse.json({ error: "entryId required" }, { status: 422 });
  }
  const parsed = rowSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { ...data } = parsed.data;
  // Scope the write to THIS assessment (already org-owned) — never update an
  // entry by id alone, or another org's entry could be modified.
  const updated = await prisma.ropaEntry.updateMany({
    where: { id: entryId.data, assessmentId: id },
    data,
  });
  if (updated.count === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const { id } = await params;
  const a = await owned(id, g.orgId);
  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const entryId = new URL(req.url).searchParams.get("entryId");
  if (!entryId) {
    return NextResponse.json({ error: "entryId required" }, { status: 422 });
  }
  await prisma.ropaEntry.deleteMany({
    where: { id: entryId, assessmentId: id },
  });
  return NextResponse.json({ ok: true });
}
