import { NextResponse } from "next/server";
import { z } from "zod";
import type { AssessmentDomain } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireGovernance } from "@/lib/compliance/governanceGate";
import { domainScore } from "@/lib/governance";
import { writeAudit } from "@/lib/audit";

const DOMAINS = ["consent", "rights", "breach"] as const;

async function owned(assessmentId: string, orgId: string) {
  return prisma.assessment.findFirst({
    where: { id: assessmentId, orgId },
    select: { id: true },
  });
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; domain: string }> },
) {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const { id, domain } = await params;
  if (!DOMAINS.includes(domain as (typeof DOMAINS)[number]))
    return NextResponse.json({ error: "Bad domain" }, { status: 422 });
  if (!(await owned(id, g.orgId)))
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  const row = await prisma.domainAssessment.findUnique({
    where: {
      assessmentId_domain: {
        assessmentId: id,
        domain: domain as AssessmentDomain,
      },
    },
  });
  return NextResponse.json({
    responses: row?.responses ?? {},
    maturityScore: row?.maturityScore ?? 0,
  });
}

const schema = z.object({
  responses: z.record(z.string(), z.number().min(0).max(2)),
});

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string; domain: string }> },
) {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const { id, domain } = await params;
  if (!DOMAINS.includes(domain as (typeof DOMAINS)[number]))
    return NextResponse.json({ error: "Bad domain" }, { status: 422 });
  if (!(await owned(id, g.orgId)))
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });

  const score = domainScore(parsed.data.responses);
  const row = await prisma.domainAssessment.upsert({
    where: {
      assessmentId_domain: {
        assessmentId: id,
        domain: domain as AssessmentDomain,
      },
    },
    update: { responses: parsed.data.responses, maturityScore: score },
    create: {
      assessmentId: id,
      domain: domain as AssessmentDomain,
      responses: parsed.data.responses,
      maturityScore: score,
    },
  });
  await writeAudit(g.user.id, "governance.domain.save", id, { domain, score });
  return NextResponse.json({ maturityScore: row.maturityScore });
}
