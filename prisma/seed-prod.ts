import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const { seedGovernanceOps } = await import("./seed-governanceops");
  const { seedSebiCscrfStandalone } = await import("./seed-governanceops");
  const { seedIso27001Standalone } = await import("./seed-governanceops");

  console.log("[prod-seed] Step 1/3 — DPDP controls…");
  const dpdp = await seedGovernanceOps(prisma);
  console.log(`[prod-seed] DPDP: ${JSON.stringify(dpdp)}`);

  console.log("[prod-seed] Step 2/3 — SEBI CSCRF controls…");
  const sebi = await seedSebiCscrfStandalone(prisma);
  console.log(`[prod-seed] SEBI: ${JSON.stringify(sebi)}`);

  console.log("[prod-seed] Step 3/3 — ISO 27001 controls…");
  const iso = await seedIso27001Standalone(prisma);
  console.log(`[prod-seed] ISO: ${JSON.stringify(iso)}`);

  const totalControls = await prisma.universalControl.count();
  const totalQuestions = await prisma.controlQuestion.count();
  const totalMappings = await prisma.frameworkMapping.count();

  console.log("\n[prod-seed] ===== Summary =====");
  console.log(`  UniversalControls: ${totalControls}`);
  console.log(`  ControlQuestions:  ${totalQuestions}`);
  console.log(`  FrameworkMappings: ${totalMappings}`);
  console.log("[prod-seed] Done.");
}

main()
  .catch((e) => {
    console.error("[prod-seed] FATAL:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
