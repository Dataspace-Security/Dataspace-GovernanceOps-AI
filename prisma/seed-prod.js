/* eslint-disable @typescript-eslint/no-require-imports */
// Minimal inline seed — creates only what's needed for the Controls page.
// Uses the Prisma client already built into the Next.js container.
// Run: docker exec -e DATABASE_URL=... app-xxx node /tmp/minimal-seed.js

const { PrismaClient } = require("/app/node_modules/@prisma/client");

const dbUrl =
  process.argv.find((a) => a.startsWith("--database-url="))?.split("=")[1] ??
  process.env.DATABASE_URL;
if (!dbUrl) {
  console.error("Need --database-url=...");
  process.exit(1);
}

const prisma = new PrismaClient({ datasourceUrl: dbUrl });

async function main() {
  // 1. Framework
  const dpdp = await prisma.framework.upsert({
    where: { key: "dpdp" },
    update: {
      name: "DPDP Act 2023",
      version: "2024",
      description: "Digital Personal Data Protection Act",
      isActive: true,
    },
    create: {
      key: "dpdp",
      name: "DPDP Act 2023",
      version: "2024",
      description: "Digital Personal Data Protection Act",
      isActive: true,
    },
  });
  console.info(`Framework: ${dpdp.key}`);

  // 2. Minimal control set (DPDP Act sections)
  const controls = [
    {
      code: "DPDP-S5",
      category: "Data Principal Rights",
      title: "Privacy Notice (Sec.5)",
      description: "Publish itemised privacy notice.",
      dpdpRef: "Sec.5",
      questions: [
        "Is the privacy notice published?",
        "Is it in all Eighth Schedule languages?",
      ],
    },
    {
      code: "DPDP-S7",
      category: "Data Principal Rights",
      title: "Right to Access (Sec.7)",
      description: "Enable data principals to access their personal data.",
      dpdpRef: "Sec.7",
      questions: [
        "Is an access request mechanism available?",
        "Does it respond within the mandated timeframe?",
      ],
    },
    {
      code: "DPDP-S8",
      category: "Data Principal Rights",
      title: "Right to Correction (Sec.8)",
      description:
        "Enable data principals to correct inaccurate personal data.",
      dpdpRef: "Sec.8",
      questions: [
        "Is a correction mechanism available?",
        "Are corrections propagated to recipients?",
      ],
    },
    {
      code: "DPDP-S9",
      category: "Data Principal Rights",
      title: "Right to Erasure (Sec.9)",
      description:
        "Enable data principals to request erasure of their personal data.",
      dpdpRef: "Sec.9",
      questions: [
        "Is an erasure mechanism available?",
        "Does erasure cascade to all systems?",
      ],
    },
    {
      code: "DPDP-S10",
      category: "Data Principal Rights",
      title: "Right to Grievance Redressal (Sec.10)",
      description: "Provide a grievance redressal mechanism.",
      dpdpRef: "Sec.10",
      questions: [
        "Is a grievance officer designated?",
        "Is the contact information publicly available?",
      ],
    },
    {
      code: "DPDP-S11",
      category: "Data Principal Rights",
      title: "Nomination (Sec.11)",
      description:
        "Enable data principals to nominate someone to act on their behalf.",
      dpdpRef: "Sec.11",
      questions: [
        "Is nomination available?",
        "Can a nominated person exercise rights?",
      ],
    },
    {
      code: "DPDP-S12",
      category: "Data Principal Rights",
      title: "Right to Information (Sec.12)",
      description: "Inform data principals about processing activities.",
      dpdpRef: "Sec.12",
      questions: [
        "Are data principals informed of processing?",
        "Is information provided in clear language?",
      ],
    },
    {
      code: "DPDP-S8A",
      category: "Accountability",
      title: "Consent Manager (Sec.8A)",
      description: "Use a consent manager for consent collection.",
      dpdpRef: "Sec.8A",
      questions: ["Is a consent manager used?", "Does it support withdrawal?"],
    },
    {
      code: "DPDP-S13",
      category: "Accountability",
      title: "Data Breach Notification (Sec.13)",
      description: "Notify the Board and affected principals of breaches.",
      dpdpRef: "Sec.13",
      questions: [
        "Is a breach notification process defined?",
        "Are notifications sent within 72 hours?",
      ],
    },
    {
      code: "DPDP-S14",
      category: "Accountability",
      title: "Data Protection Impact Assessment (Sec.14)",
      description: "Conduct DPIA for significant processing.",
      dpdpRef: "Sec.14",
      questions: ["Are DPIAs conducted?", "Are they documented and reviewed?"],
    },
    {
      code: "DPDP-S15",
      category: "Accountability",
      title: "Audit (Sec.15)",
      description: "Maintain records and enable audit.",
      dpdpRef: "Sec.15",
      questions: [
        "Are processing records maintained?",
        "Are audits conducted periodically?",
      ],
    },
    {
      code: "DPDP-S16",
      category: "Accountability",
      title: "Data Protection Officer (Sec.16)",
      description: "Appoint a DPO for significant data fiduciaries.",
      dpdpRef: "Sec.16",
      questions: [
        "Is a DPO appointed?",
        "Does the DPO have direct access to leadership?",
      ],
    },
    {
      code: "DPDP-S17",
      category: "Accountability",
      title: "Data Fiduciary Duties (Sec.17)",
      description: "Fulfil duties of a data fiduciary.",
      dpdpRef: "Sec.17",
      questions: [
        "Are fiduciary duties documented?",
        "Are employees trained on obligations?",
      ],
    },
    {
      code: "DPDP-S18",
      category: "Accountability",
      title: "Processing by State (Sec.18)",
      description: "Comply with processing obligations for state entities.",
      dpdpRef: "Sec.18",
      questions: [
        "Does the organisation process data for the state?",
        "Are state processing obligations met?",
      ],
    },
    {
      code: "DPDP-S19",
      category: "Accountability",
      title: "Transfers outside India (Sec.19)",
      description: "Ensure adequate safeguards for cross-border transfers.",
      dpdpRef: "Sec.19",
      questions: [
        "Is cross-border transfer governed by policy?",
        "Are adequacy assessments performed?",
      ],
    },
    {
      code: "DPDP-S20",
      category: "Accountability",
      title: "Exemptions (Sec.20)",
      description: "Document and justify any exemptions relied upon.",
      dpdpRef: "Sec.20",
      questions: [
        "Are exemptions documented?",
        "Are they reviewed for continued applicability?",
      ],
    },
    {
      code: "DPDP-S21",
      category: "Accountability",
      title: "Voluntary Undertaking (Sec.21)",
      description: "Accept voluntary undertakings from data fiduciaries.",
      dpdpRef: "Sec.21",
      questions: [
        "Is a voluntary undertaking framework in place?",
        "Are undertakings monitored?",
      ],
    },
    {
      code: "DPDP-S22",
      category: "Penalties",
      title: "Penalties (Sec.22)",
      description: "Understand and comply with penalty provisions.",
      dpdpRef: "Sec.22",
      questions: [
        "Are staff aware of penalty provisions?",
        "Are compliance gaps addressed promptly?",
      ],
    },
    {
      code: "DPDP-S23",
      category: "Penalties",
      title: "Offences (Sec.23)",
      description: "Prevent offences under the Act.",
      dpdpRef: "Sec.23",
      questions: [
        "Are offence provisions understood?",
        "Are controls in place to prevent offences?",
      ],
    },
    {
      code: "DPDP-S24",
      category: "Appeals",
      title: "Appeals (Sec.24)",
      description: "Handle appeals from Board orders.",
      dpdpRef: "Sec.24",
      questions: [
        "Is an appeals process documented?",
        "Are appeal rights communicated?",
      ],
    },
    {
      code: "DPDP-S25",
      category: "Appeals",
      title: "Appellate Tribunal (Sec.25)",
      description: "Engage with the Appellate Tribunal process.",
      dpdpRef: "Sec.25",
      questions: [
        "Is the Appellate Tribunal process understood?",
        "Are tribunal procedures documented?",
      ],
    },
    {
      code: "DPDP-S26",
      category: "Misc",
      title: "Miscellaneous (Sec.26)",
      description: "Miscellaneous provisions.",
      dpdpRef: "Sec.26",
      questions: [
        "Are miscellaneous provisions reviewed?",
        "Is a legal register maintained?",
      ],
    },
    {
      code: "DPDP-S27",
      category: "Misc",
      title: "Power to Make Rules (Sec.27)",
      description: "Comply with rules made under the Act.",
      dpdpRef: "Sec.27",
      questions: [
        "Are applicable rules tracked?",
        "Are changes to rules reviewed?",
      ],
    },
    {
      code: "DPDP-S28",
      category: "Misc",
      title: "Power to Issue Directions (Sec.28)",
      description: "Comply with directions from the Board.",
      dpdpRef: "Sec.28",
      questions: [
        "Are Board directions tracked?",
        "Is compliance with directions monitored?",
      ],
    },
    {
      code: "DPDP-S29",
      category: "Misc",
      title: "Transitional Provisions (Sec.29)",
      description: "Manage transitional compliance.",
      dpdpRef: "Sec.29",
      questions: [
        "Are transitional provisions understood?",
        "Is a transition plan in place?",
      ],
    },
    {
      code: "DPDP-S30",
      category: "Misc",
      title: "Repeal (Sec.30)",
      description: "Manage repeal of the IT Act provisions.",
      dpdpRef: "Sec.30",
      questions: [
        "Is the repeal impact assessed?",
        "Are impacted processes updated?",
      ],
    },
  ];

  const codeToId = new Map();
  for (const c of controls) {
    const control = await prisma.universalControl.upsert({
      where: { code: c.code },
      update: {
        category: c.category,
        title: c.title,
        description: c.description,
        riskWeight: 1,
        applicabilityRules: { always: true },
      },
      create: {
        code: c.code,
        category: c.category,
        title: c.title,
        description: c.description,
        riskWeight: 1,
        applicabilityRules: { always: true },
      },
    });
    codeToId.set(c.code, control.id);

    // Questions
    const qCount = await prisma.controlQuestion.count({
      where: { universalControlId: control.id },
    });
    if (qCount === 0) {
      await prisma.controlQuestion.createMany({
        data: c.questions.map((text, i) => ({
          universalControlId: control.id,
          text,
          helpText: null,
          evidenceRequired: false,
          order: i,
        })),
      });
    }

    // Framework mapping
    await prisma.frameworkMapping.upsert({
      where: {
        universalControlId_frameworkId: {
          universalControlId: control.id,
          frameworkId: dpdp.id,
        },
      },
      update: { reference: `DPDP ${c.dpdpRef}`, weight: 1 },
      create: {
        universalControlId: control.id,
        frameworkId: dpdp.id,
        reference: `DPDP ${c.dpdpRef}`,
        weight: 1,
      },
    });
  }

  const totalControls = await prisma.universalControl.count();
  const totalMappings = await prisma.frameworkMapping.count();
  const totalQuestions = await prisma.controlQuestion.count();
  console.info(`Controls: ${controls.length} created (${totalControls} total)`);
  console.info(`Mappings: ${totalMappings}`);
  console.info(`Questions: ${totalQuestions}`);

  // 3. Benchmarks
  const benchmarks = [
    {
      id: "bench-2026-q2",
      quarter: "2026-Q2",
      score: 0,
      controlCount: totalControls,
    },
  ];
  for (const b of benchmarks) {
    await prisma.benchmarkSnapshot.upsert({
      where: { id: b.id },
      update: b,
      create: b,
    });
  }
  console.info(`Benchmarks: ${benchmarks.length}`);

  console.info("Seed complete!");
}

main().catch((e) => {
  console.error("SEED ERROR:", e);
  process.exit(1);
});
