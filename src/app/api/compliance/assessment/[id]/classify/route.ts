import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { profileToFlags } from "@/lib/compliance/engine";
import { classifyOrg } from "@/lib/assessment";

/** Re-run the deterministic classification for an assessment. */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { orgId } = await requireOrg();
  const { id } = await params;

  const assessment = await prisma.assessment.findFirst({
    where: { id, orgId },
    include: { companyProfile: true },
  });
  if (!assessment) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { role, rationale } = classifyOrg(
    profileToFlags(assessment.companyProfile),
  );
  await prisma.classification.upsert({
    where: { assessmentId: id },
    update: { role, rationale },
    create: { assessmentId: id, role, rationale },
  });

  return NextResponse.json({ role, rationale });
}
