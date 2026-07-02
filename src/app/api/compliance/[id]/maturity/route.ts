import { NextResponse } from "next/server";
import type { MaturityLevel } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireGovernance } from "@/lib/compliance/governanceGate";
import { scoreForAssessment } from "@/lib/compliance/engine";
import { computeMaturity } from "@/lib/governance";

/**
 * Privacy Maturity Model: per-category control scores (+ domain scores) → L1-5
 * current/target with effort. Persists a MaturityResult snapshot.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const g = await requireGovernance();
  if (!g.ok) return g.res;
  const { id } = await params;
  const a = await prisma.assessment.findFirst({
    where: { id, orgId: g.orgId },
    select: { id: true },
  });
  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const score = await scoreForAssessment(id);
  if (!score) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Fold any domain assessments in as extra maturity dimensions.
  const domains = await prisma.domainAssessment.findMany({
    where: { assessmentId: id },
    select: { domain: true, maturityScore: true },
  });

  const dimensions = [
    ...score.perCategory,
    ...domains.map((d) => ({
      category: `Domain: ${d.domain}`,
      score: d.maturityScore,
    })),
  ];

  const model = computeMaturity(score.overall, dimensions);

  await prisma.maturityResult.upsert({
    where: { assessmentId: id },
    update: {
      currentLevel: model.currentLevel as MaturityLevel,
      targetLevel: model.targetLevel as MaturityLevel,
      byDimension: model.byDimension,
      estimatedEffortMonths: model.estimatedEffortMonths,
    },
    create: {
      assessmentId: id,
      currentLevel: model.currentLevel as MaturityLevel,
      targetLevel: model.targetLevel as MaturityLevel,
      byDimension: model.byDimension,
      estimatedEffortMonths: model.estimatedEffortMonths,
    },
  });

  return NextResponse.json(model);
}
