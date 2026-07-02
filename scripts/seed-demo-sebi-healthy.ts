// One-off: give the Dataspace Demo org (seed-org-demo) a healthy SEBI CSCRF
// posture for marketing screenshots. Acme is left untouched (e2e relies on it).
// Run: set -a; source .env; set +a; npx tsx scripts/seed-demo-sebi-healthy.ts
import { prisma } from "../src/lib/prisma";
import { getOrCreateSebiAssessment } from "../src/lib/sebi/assessment";
import { getSebiReadiness, getSebiCci } from "../src/lib/sebi/assessment";

const ORG = "seed-org-demo";

async function main() {
  await prisma.sebiProfile.upsert({
    where: { orgId: ORG },
    update: {
      reType: "stock_exchange",
      reCategory: "mii",
      categorySource: "self_declared",
    },
    create: {
      orgId: ORG,
      reType: "stock_exchange",
      reCategory: "mii",
      categorySource: "self_declared",
    },
  });

  const assessmentId = await getOrCreateSebiAssessment(ORG);
  const items = await prisma.assessmentItem.findMany({
    where: { assessmentId },
    orderBy: { id: "asc" },
    select: { id: true },
  });

  // Healthy but believable: ~87% implemented, ~8% partial, ~5% open.
  const statusFor = (i: number) =>
    i % 20 === 7 ? "not_implemented" : i % 12 === 5 ? "partial" : "implemented";

  for (let i = 0; i < items.length; i++) {
    await prisma.assessmentItem.update({
      where: { id: items[i].id },
      data: { status: statusFor(i) },
    });
  }

  const [readiness, cci] = await Promise.all([
    getSebiReadiness(ORG),
    getSebiCci(ORG),
  ]);
  console.log("items:", items.length);
  console.log(
    "readiness:",
    readiness?.readinessScore,
    "answered:",
    `${readiness?.answered}/${readiness?.total}`,
  );
  console.log("cci:", cci?.overall.index, "band:", cci?.overall.band.label);
}

main().finally(() => prisma.$disconnect());
