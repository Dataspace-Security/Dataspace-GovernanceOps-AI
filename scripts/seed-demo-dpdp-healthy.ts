// One-off: give the Dataspace Demo org (seed-org-demo) a healthy DPDP posture
// for the marketing hero screenshot. Acme is left untouched (e2e relies on it).
// Run: set -a; source .env; set +a; npx tsx scripts/seed-demo-dpdp-healthy.ts
import { prisma } from "../src/lib/prisma";
import {
  createAssessment,
  recomputeAssessment,
} from "../src/lib/compliance/engine";
import { getTrustScoreForOrg } from "../src/lib/program/trust-score";

const ORG = "seed-org-demo";

async function main() {
  // Human greeting on the dashboard ("Welcome, Priya")
  await prisma.user.updateMany({
    where: { email: "demo@dataspace.test" },
    data: { name: "Priya Sharma" },
  });

  let assessment = await prisma.assessment.findFirst({
    where: { orgId: ORG, frameworkIds: { has: "dpdp" }, status: "in_progress" },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (!assessment) {
    const profile = await prisma.companyProfile.findFirst({
      where: { orgId: ORG },
      select: { id: true },
    });
    if (!profile) throw new Error("demo org has no company profile");
    const id = await createAssessment(ORG, profile.id, ["dpdp"], {
      departments: ["HR", "Engineering", "Sales", "Finance"],
      dataCategories: ["contact", "financial", "employment"],
      processingActivities: ["payroll", "crm", "support"],
      thirdPartyTypes: ["cloud_hosting", "payment_processor", "analytics"],
    });
    assessment = { id };
  }

  const items = await prisma.assessmentItem.findMany({
    where: { assessmentId: assessment.id, applicable: true },
    orderBy: [{ universalControlId: "asc" }, { id: "asc" }],
    select: { id: true, universalControlId: true },
  });

  // Group per control: a few controls keep amber/red so it reads as a real
  // running program (3 warning, 1 critical), the rest fully implemented.
  const byControl = new Map<string, string[]>();
  for (const i of items) {
    const arr = byControl.get(i.universalControlId) ?? [];
    arr.push(i.id);
    byControl.set(i.universalControlId, arr);
  }
  const controls = [...byControl.keys()];
  const partialControls = new Set(controls.filter((_, i) => i % 9 === 4));
  const openControl = controls[controls.length - 2];

  for (const [controlId, itemIds] of byControl) {
    for (let i = 0; i < itemIds.length; i++) {
      let status: "implemented" | "partial" | "not_implemented" = "implemented";
      if (partialControls.has(controlId) && i === 0) status = "partial";
      if (controlId === openControl && i === 0) status = "not_implemented";
      await prisma.assessmentItem.update({
        where: { id: itemIds[i] },
        data: { status },
      });
    }
  }

  // Verified link evidence on every item: monitoring health treats any
  // implemented item without evidence as a warning, so coverage must be total.
  for (const [controlId, itemIds] of byControl) {
    for (const itemId of itemIds) {
      const existing = await prisma.evidence.count({
        where: { assessmentItemId: itemId },
      });
      if (existing === 0) {
        await prisma.evidence.create({
          data: {
            assessmentItemId: itemId,
            kind: "link",
            url: `https://intranet.dataspace.example/policies/${controlId.slice(-6)}`,
            status: "verified",
            note: "Policy & procedure record",
          },
        });
      }
    }
  }

  await recomputeAssessment(assessment.id);

  const trust = await getTrustScoreForOrg(ORG);
  console.log("controls:", controls.length, "items:", items.length);
  console.log(trust);
}

main().finally(() => prisma.$disconnect());
