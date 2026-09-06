import type { PrismaClient, Prisma } from "@prisma/client";
import {
  DPDP_CONTROLS,
  DPDP_FRAMEWORK,
  PLANS,
  CATALOGS,
  SEBI_CSCRF_FRAMEWORK,
  SEBI_CSCRF_STANDARDS,
  SEBI_CSCRF_FUNCTIONS,
  ISO_27001_FRAMEWORK,
  ISO_27001_ANNEX_A,
  ISO_27001_CLAUSES,
  ISO_THEME,
  REG_UPDATES,
} from "./seed-data";

// Seeds the GovernanceOps GRC foundation: the DPDP framework, the universal
// control library (controls + questions), DPDP framework mappings, control
// dependencies, SaaS plans and the scoping catalogs. Fully idempotent.
export async function seedGovernanceOps(prisma: PrismaClient) {
  // 1 · Framework(dpdp)
  const dpdp = await prisma.framework.upsert({
    where: { key: DPDP_FRAMEWORK.key },
    update: {
      name: DPDP_FRAMEWORK.name,
      version: DPDP_FRAMEWORK.version,
      description: DPDP_FRAMEWORK.description,
      planTier: DPDP_FRAMEWORK.planTier,
      isActive: true,
    },
    create: { ...DPDP_FRAMEWORK, isActive: true },
  });

  // 2 · Universal controls + questions + DPDP framework mappings
  const codeToId = new Map<string, string>();
  for (const c of DPDP_CONTROLS) {
    const control = await prisma.universalControl.upsert({
      where: { code: c.code },
      update: {
        category: c.category,
        title: c.title,
        description: c.description,
        riskWeight: c.riskWeight,
        applicabilityRules: c.applicabilityRules as Prisma.InputJsonValue,
        evidence: c.evidence ?? null,
        owner: c.owner ?? null,
        department: c.department ?? null,
        frequency: c.frequency ?? null,
      },
      create: {
        code: c.code,
        category: c.category,
        title: c.title,
        description: c.description,
        riskWeight: c.riskWeight,
        applicabilityRules: c.applicabilityRules as Prisma.InputJsonValue,
        evidence: c.evidence ?? null,
        owner: c.owner ?? null,
        department: c.department ?? null,
        frequency: c.frequency ?? null,
      },
    });
    codeToId.set(c.code, control.id);

    // Questions: create once. Skip if they already exist — once assessments
    // reference them (AssessmentItem FK), deleting/recreating would be blocked.
    const existingQ = await prisma.controlQuestion.count({
      where: { universalControlId: control.id },
    });
    if (existingQ === 0) {
      await prisma.controlQuestion.createMany({
        data: c.questions.map((q, i) => ({
          universalControlId: control.id,
          text: q.text,
          helpText: q.helpText ?? null,
          evidenceRequired: q.evidenceRequired ?? false,
          order: i,
        })),
      });
    }

    // DPDP framework mapping (the crosswalk reference + penalty exposure).
    await prisma.frameworkMapping.upsert({
      where: {
        universalControlId_frameworkId: {
          universalControlId: control.id,
          frameworkId: dpdp.id,
        },
      },
      update: {
        reference: `DPDP ${c.dpdpReference}`,
        weight: c.riskWeight,
        penaltyExposure: c.penaltyExposure ?? null,
      },
      create: {
        universalControlId: control.id,
        frameworkId: dpdp.id,
        reference: `DPDP ${c.dpdpReference}`,
        weight: c.riskWeight,
        penaltyExposure: c.penaltyExposure ?? null,
      },
    });
  }

  // 3 · Control dependencies (after all controls exist). Rebuild cleanly.
  await prisma.controlDependency.deleteMany({});
  for (const c of DPDP_CONTROLS) {
    for (const dep of c.dependsOn ?? []) {
      const universalControlId = codeToId.get(c.code)!;
      const dependsOnControlId = codeToId.get(dep)!;
      await prisma.controlDependency.upsert({
        where: {
          universalControlId_dependsOnControlId: {
            universalControlId,
            dependsOnControlId,
          },
        },
        update: {},
        create: { universalControlId, dependsOnControlId },
      });
    }
  }

  // 4 · SaaS plans
  for (const p of PLANS) {
    await prisma.plan.upsert({
      where: { key: p.key },
      update: {
        name: p.name,
        priceMonthly: p.priceMonthly,
        priceAnnual: p.priceAnnual,
        seatLimit: p.seatLimit,
        features: p.features as Prisma.InputJsonValue,
      },
      create: {
        key: p.key,
        name: p.name,
        priceMonthly: p.priceMonthly,
        priceAnnual: p.priceAnnual,
        seatLimit: p.seatLimit,
        features: p.features as Prisma.InputJsonValue,
      },
    });
  }

  // 5 · Scoping catalogs
  for (const cat of CATALOGS) {
    await prisma.catalog.upsert({
      where: { key: cat.key },
      update: { label: cat.label, items: cat.items },
      create: { key: cat.key, label: cat.label, items: cat.items },
    });
  }

  const questionCount = await prisma.controlQuestion.count();
  const dependencyCount = await prisma.controlDependency.count();
  return {
    frameworks: 1,
    controls: DPDP_CONTROLS.length,
    questions: questionCount,
    mappings: DPDP_CONTROLS.length,
    dependencies: dependencyCount,
    plans: PLANS.length,
    catalogs: CATALOGS.length,
  };
}

/**
 * Seed the SEBI CSCRF **standalone** framework (Sprint 40, S40-5). SEBI is a
 * fully independent product: this seeds every CSCRF *standard* from
 * `SEBI_CSCRF_STANDARDS` as its own native UniversalControl (code `SEBI-<code>`)
 * with one implementation question, mapped natively to the `sebi_cscrf`
 * framework. SEBI does NOT crosswalk onto the DPDP control library — the two
 * frameworks are independent, so SEBI CSCRF never appears under DPDP.
 *
 * Fully idempotent: controls upserted by code; one question created per control
 * only when absent (never deletes, to preserve existing AssessmentItems);
 * mappings upserted on the (control, framework) unique key.
 */
export async function seedSebiCscrfStandalone(prisma: PrismaClient) {
  const sebi = await prisma.framework.upsert({
    where: { key: SEBI_CSCRF_FRAMEWORK.key },
    update: { isActive: true },
    create: { ...SEBI_CSCRF_FRAMEWORK, isActive: true },
  });

  let controls = 0;
  let questions = 0;
  let mappings = 0;

  for (const std of SEBI_CSCRF_STANDARDS) {
    const code = `SEBI-${std.code}`;
    const category = `SEBI ${SEBI_CSCRF_FUNCTIONS[std.fn]}`;
    const title = `${std.code} · ${std.title}`;

    const control = await prisma.universalControl.upsert({
      where: { code },
      update: {
        category,
        title,
        description: std.description,
        riskWeight: std.riskWeight,
        evidence: std.evidence,
        applicabilityRules: { always: true } as Prisma.InputJsonValue,
      },
      create: {
        code,
        category,
        title,
        description: std.description,
        riskWeight: std.riskWeight,
        evidence: std.evidence,
        applicabilityRules: { always: true } as Prisma.InputJsonValue,
      },
      select: { id: true },
    });
    controls++;

    // One implementation question per standard — created only if none exists.
    const existingQ = await prisma.controlQuestion.findFirst({
      where: { universalControlId: control.id },
      select: { id: true },
    });
    if (!existingQ) {
      await prisma.controlQuestion.create({
        data: {
          universalControlId: control.id,
          text: `Has the entity implemented "${std.title}" as required by SEBI CSCRF ${std.code}?`,
          helpText: std.description,
          evidenceRequired: true,
          order: 0,
        },
      });
      questions++;
    }

    const reference =
      std.torClauses.length > 0
        ? `SEBI CSCRF ${std.code} (Cyber Audit TOR ${std.torClauses.join(", ")})`
        : `SEBI CSCRF ${std.code}`;

    await prisma.frameworkMapping.upsert({
      where: {
        universalControlId_frameworkId: {
          universalControlId: control.id,
          frameworkId: sebi.id,
        },
      },
      update: { reference, weight: std.riskWeight },
      create: {
        universalControlId: control.id,
        frameworkId: sebi.id,
        reference,
        weight: std.riskWeight,
      },
    });
    mappings++;
  }

  return {
    framework: SEBI_CSCRF_FRAMEWORK.key,
    standalone: true,
    controls,
    questions,
    mappings,
  };
}

// ISO/IEC 27001:2022 standalone framework — native ISO-* controls (93 Annex A
// controls across 4 themes + the management-system clauses 4–10), each as its
// own UniversalControl with one implementation question and an iso_27001
// FrameworkMapping. Idempotent. Independent of DPDP/SEBI (shared evidence only).
export async function seedIso27001Standalone(prisma: PrismaClient) {
  const iso = await prisma.framework.upsert({
    where: { key: ISO_27001_FRAMEWORK.key },
    update: { isActive: true },
    create: { ...ISO_27001_FRAMEWORK, isActive: true },
  });

  let controls = 0;
  let questions = 0;
  let mappings = 0;

  const upsertControl = async (input: {
    code: string;
    category: string;
    title: string;
    description: string;
    riskWeight: number;
    evidence: string;
    questionText: string;
    questionHelp: string;
    reference: string;
  }) => {
    const control = await prisma.universalControl.upsert({
      where: { code: input.code },
      update: {
        category: input.category,
        title: input.title,
        description: input.description,
        riskWeight: input.riskWeight,
        evidence: input.evidence,
        applicabilityRules: { always: true } as Prisma.InputJsonValue,
      },
      create: {
        code: input.code,
        category: input.category,
        title: input.title,
        description: input.description,
        riskWeight: input.riskWeight,
        evidence: input.evidence,
        applicabilityRules: { always: true } as Prisma.InputJsonValue,
      },
      select: { id: true },
    });
    controls++;

    const existingQ = await prisma.controlQuestion.findFirst({
      where: { universalControlId: control.id },
      select: { id: true },
    });
    if (!existingQ) {
      await prisma.controlQuestion.create({
        data: {
          universalControlId: control.id,
          text: input.questionText,
          helpText: input.questionHelp,
          evidenceRequired: true,
          order: 0,
        },
      });
      questions++;
    }

    await prisma.frameworkMapping.upsert({
      where: {
        universalControlId_frameworkId: {
          universalControlId: control.id,
          frameworkId: iso.id,
        },
      },
      update: { reference: input.reference, weight: input.riskWeight },
      create: {
        universalControlId: control.id,
        frameworkId: iso.id,
        reference: input.reference,
        weight: input.riskWeight,
      },
    });
    mappings++;
  };

  // Annex A controls (93).
  for (const c of ISO_27001_ANNEX_A) {
    await upsertControl({
      code: `ISO-${c.code}`,
      category: `ISO Annex A — ${ISO_THEME[c.theme].label}`,
      title: `${c.code} · ${c.title}`,
      description: c.intent,
      riskWeight: c.riskWeight,
      evidence: c.evidence,
      questionText: `Has the organisation implemented "${c.title}" (${c.code})?`,
      questionHelp: c.intent,
      reference: `ISO/IEC 27001:2022 ${c.code}`,
    });
  }

  // Management-system clauses 4–10 (conformance). Real ISO/IEC 27001:2022
  // top-level clause titles (not a generic "Management System" label).
  const ISO_CLAUSE_TITLES: Record<number, string> = {
    4: "Context of the organization",
    5: "Leadership",
    6: "Planning",
    7: "Support",
    8: "Operation",
    9: "Performance evaluation",
    10: "Improvement",
  };
  for (const cl of ISO_27001_CLAUSES) {
    await upsertControl({
      code: `ISO-CL.${cl.code}`,
      category: `Clause ${cl.clause} · ${ISO_CLAUSE_TITLES[cl.clause] ?? "Management System"}`,
      title: `${cl.code} · ${cl.title}`,
      description: cl.requirement,
      riskWeight: 3,
      evidence: cl.evidence,
      questionText: `Does the ISMS conform to clause ${cl.code} (${cl.title})?`,
      questionHelp: cl.requirement,
      reference: `ISO/IEC 27001:2022 clause ${cl.code}`,
    });
  }

  return {
    framework: ISO_27001_FRAMEWORK.key,
    standalone: true,
    controls,
    questions,
    mappings,
  };
}

/**
 * Seed the Regulatory Watch feed: regulator updates tagged to the universal
 * controls they impact. Idempotent — matched by (frameworkKey, title). Re-links
 * impacted controls each run so edits to the seed data take effect.
 */
export async function seedRegUpdates(prisma: PrismaClient) {
  let seeded = 0;
  for (const u of REG_UPDATES) {
    const framework = await prisma.framework.findUnique({
      where: { key: u.frameworkKey },
      select: { id: true },
    });
    if (!framework) continue;

    const controls = await prisma.universalControl.findMany({
      where: { code: { in: u.impactedControlCodes } },
      select: { id: true },
    });
    const connect = controls.map((c) => ({ id: c.id }));

    const existing = await prisma.regulatoryUpdate.findFirst({
      where: { frameworkId: framework.id, title: u.title },
      select: { id: true },
    });

    if (existing) {
      await prisma.regulatoryUpdate.update({
        where: { id: existing.id },
        data: {
          source: u.source,
          summary: u.summary,
          publishedAt: new Date(u.publishedAt),
          status: u.status,
          impactedControls: { set: connect },
        },
      });
    } else {
      await prisma.regulatoryUpdate.create({
        data: {
          frameworkId: framework.id,
          source: u.source,
          title: u.title,
          summary: u.summary,
          publishedAt: new Date(u.publishedAt),
          status: u.status,
          impactedControls: { connect },
        },
      });
    }
    seeded++;
  }
  return { updates: seeded };
}

// Anonymised benchmark snapshots (premium peer comparison). Pre-aggregated, so no
// per-org data is ever exposed; only surfaced when sampleSize ≥ k-anon threshold.
const BENCHMARKS = [
  { industry: "Stock broking", avg: 61, p50: 58, p90: 84, n: 18 },
  { industry: "NBFC", avg: 57, p50: 55, p90: 80, n: 22 },
  { industry: "Banking", avg: 68, p50: 66, p90: 90, n: 14 },
  { industry: "Fintech", avg: 54, p50: 52, p90: 79, n: 31 },
  { industry: "Healthcare", avg: 49, p50: 47, p90: 74, n: 12 },
  { industry: "default", avg: 55, p50: 53, p90: 78, n: 120 },
];

/** Seed anonymised benchmark snapshots for the current period (idempotent). */
export async function seedBenchmarks(prisma: PrismaClient, periodKey: string) {
  const dpdp = await prisma.framework.findUnique({ where: { key: "dpdp" } });
  if (!dpdp) return 0;
  for (const b of BENCHMARKS) {
    await prisma.benchmarkSnapshot.upsert({
      where: {
        frameworkId_industry_periodKey: {
          frameworkId: dpdp.id,
          industry: b.industry,
          periodKey,
        },
      },
      update: { sampleSize: b.n, avgReadiness: b.avg, p50: b.p50, p90: b.p90 },
      create: {
        frameworkId: dpdp.id,
        industry: b.industry,
        periodKey,
        sampleSize: b.n,
        avgReadiness: b.avg,
        p50: b.p50,
        p90: b.p90,
      },
    });
  }
  return BENCHMARKS.length;
}
