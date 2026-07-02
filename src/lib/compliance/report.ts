import { statusScore, type RiskRating } from "@/lib/assessment";
import {
  getAssessmentForOrg,
  groupByControl,
  getActionPlan,
  getBlockedMap,
} from "./queries";
import { prisma } from "@/lib/prisma";

const ROLE_LABEL: Record<string, string> = {
  data_fiduciary: "Data Fiduciary",
  significant_data_fiduciary: "Significant Data Fiduciary",
  data_processor: "Data Processor",
  govt_entity: "Government Entity",
  exempt: "Exempt",
};
const MATURITY_LABEL: Record<string, string> = {
  L1_ad_hoc: "L1 · Ad hoc",
  L2_developing: "L2 · Developing",
  L3_managed: "L3 · Managed",
  L4_measured: "L4 · Measured",
  L5_optimized: "L5 · Optimized",
};
const STATUS_LABEL: Record<string, string> = {
  implemented: "Implemented",
  partial: "Partial",
  not_implemented: "Not implemented",
  na: "N/A",
};

function ratingFromWeight(w: number): RiskRating {
  if (w >= 5) return "high";
  if (w >= 3) return "med";
  return "low";
}

export type ReportControl = {
  code: string;
  title: string;
  category: string;
  reference: string | null;
  penalty: string | null;
  riskWeight: number;
  score: number | null; // null = N/A
  statusLabel: string; // dominant status summary
  recommendation: string | null; // AI or rule-derived
  priority: string | null;
  ownerRole: string | null;
  items: {
    text: string;
    status: string;
    statusLabel: string;
    blocked: boolean;
    evidenceCount: number;
    evidenceVerified: number;
  }[];
};

export type RoadmapPhase = {
  phase: number;
  title: string;
  focus: string;
  controlCodes: string[];
};

export type ReportModel = {
  company: string;
  role: string;
  roleLabel: string;
  rationale: string;
  generatedAt: Date;
  aiGenerated: boolean;
  executiveSummary: string | null;
  roadmap: RoadmapPhase[] | null;
  benchmark: {
    industry: string;
    avgReadiness: number;
    p90: number;
    sampleSize: number;
  } | null;
  reviewDueDate: string | null;
  frameworks: { key: string; name: string; score: number; maturity: string }[];
  readiness: number;
  maturityLabel: string;
  effort: string | null;
  estimatedDays: number | null;
  budgetBand: string | null;
  counts: {
    controls: number;
    questions: number;
    implemented: number;
    partial: number;
    notImplemented: number;
    na: number;
    openGaps: number;
    blocked: number;
    evidence: number;
  };
  controls: ReportControl[];
  gaps: {
    code: string;
    control: string;
    category: string;
    reference: string | null;
    priority: string;
    blocked: boolean;
  }[];
  topRisks: {
    control: string;
    rating: RiskRating;
    reference: string | null;
    reason: string;
  }[];
  actionPlan: Awaited<ReturnType<typeof getActionPlan>>;
  remediation: {
    title: string;
    priority: string;
    status: string;
    due: Date | null;
  }[];
  ropa: {
    department: string;
    dataCategories: string;
    purpose: string;
    legalBasis: string | null;
    retention: string | null;
    recipients: string;
    owner: string | null;
  }[];
};

/** Build the full, serialisable report model for an assessment (or null). */
export async function buildReportModel(
  assessmentId: string,
  orgId: string,
): Promise<ReportModel | null> {
  const a = await getAssessmentForOrg(assessmentId, orgId);
  if (!a) return null;

  const grouped = groupByControl(a);
  const blockedMap = await getBlockedMap(a);
  const actionPlan = await getActionPlan(assessmentId);

  let implemented = 0,
    partial = 0,
    notImplemented = 0,
    na = 0,
    evidence = 0;

  const controls: ReportControl[] = grouped.map((g) => {
    const scores: number[] = [];
    const items = g.items.map((it) => {
      const s = statusScore(it.status);
      if (it.applicable && s !== null) scores.push(s);
      if (it.status === "implemented") implemented++;
      else if (it.status === "partial") partial++;
      else if (it.status === "not_implemented") notImplemented++;
      else na++;
      evidence += it.evidence.length;
      return {
        text: it.question.text,
        status: it.status,
        statusLabel: STATUS_LABEL[it.status],
        blocked: it.blocked,
        evidenceCount: it.evidence.length,
        evidenceVerified: it.evidence.filter((e) => e.status === "verified")
          .length,
      };
    });
    const score = scores.length
      ? Math.round(scores.reduce((x, y) => x + y, 0) / scores.length)
      : null;
    const statusLabel =
      score === null
        ? "N/A"
        : score >= 100
          ? "Implemented"
          : score <= 0
            ? "Not implemented"
            : "Partial";
    // AI / rule enrichment is stored per item (uniform across a control).
    const enriched = g.items.find((it) => it.recommendation) ?? g.items[0];
    return {
      code: g.control.code,
      title: g.control.title,
      category: g.control.category,
      reference: g.control.mappings[0]?.reference ?? null,
      penalty: g.control.mappings[0]?.penaltyExposure ?? null,
      riskWeight: g.control.riskWeight,
      score,
      statusLabel,
      recommendation: enriched?.recommendation ?? null,
      priority: enriched?.priority ?? null,
      ownerRole: enriched?.ownerRole ?? null,
      items,
    };
  });

  const openGaps = a.items.filter(
    (i) =>
      i.applicable &&
      (i.status === "not_implemented" || i.status === "partial"),
  ).length;

  // Gaps at control level (controls with any open item).
  const gaps = controls
    .filter((c) =>
      c.items.some(
        (i) => i.status === "not_implemented" || i.status === "partial",
      ),
    )
    .map((c) => {
      const entry = actionPlan.find((e) => e.controlCode === c.code);
      return {
        code: c.code,
        control: c.title,
        category: c.category,
        reference: c.reference,
        priority: entry?.priority ?? "med",
        blocked:
          blockedMap.get(
            grouped.find((g) => g.control.code === c.code)!.control.id,
          )?.blocked ?? false,
      };
    });

  // Top risks: open high-weight controls, by weight.
  const topRisks = controls
    .filter(
      (c) =>
        c.riskWeight >= 4 &&
        c.items.some(
          (i) => i.status === "not_implemented" || i.status === "partial",
        ),
    )
    .sort((x, y) => y.riskWeight - x.riskWeight)
    .slice(0, 8)
    .map((c) => ({
      control: c.title,
      rating: ratingFromWeight(c.riskWeight),
      reference: c.reference,
      reason:
        c.statusLabel === "Not implemented"
          ? "Control not implemented"
          : "Control only partially implemented",
    }));

  const remediationRows = await prisma.remediationTask.findMany({
    where: { item: { assessmentId } },
    orderBy: { dueDate: "asc" },
    select: { title: true, priority: true, status: true, dueDate: true },
  });

  const ropaRows = await prisma.ropaEntry.findMany({
    where: { assessmentId },
    orderBy: { department: "asc" },
  });
  const ropa: ReportModel["ropa"] = ropaRows.map((r) => ({
    department: r.department,
    dataCategories: r.dataCategories.join("; "),
    purpose: r.purpose,
    legalBasis: r.legalBasis,
    retention: r.retention,
    recipients: r.recipients.join("; "),
    owner: r.owner,
  }));

  const roadmap = Array.isArray(a.roadmap)
    ? (a.roadmap as unknown as RoadmapPhase[])
    : null;

  // Benchmark (k-anonymity ≥ 5): match the org's industry, else the baseline.
  const K_ANON = 5;
  const industry = a.companyProfile.industrySector;
  const snapshot =
    (await prisma.benchmarkSnapshot.findFirst({
      where: { industry, sampleSize: { gte: K_ANON } },
      orderBy: { periodKey: "desc" },
    })) ??
    (await prisma.benchmarkSnapshot.findFirst({
      where: { industry: "default", sampleSize: { gte: K_ANON } },
      orderBy: { periodKey: "desc" },
    }));
  const benchmark = snapshot
    ? {
        industry:
          snapshot.industry === "default"
            ? "All industries"
            : snapshot.industry,
        avgReadiness: snapshot.avgReadiness,
        p90: snapshot.p90,
        sampleSize: snapshot.sampleSize,
      }
    : null;

  // Continuous monitoring: re-assessment due 90 days after creation.
  const due = new Date(a.createdAt);
  due.setDate(due.getDate() + 90);
  const reviewDueDate = due.toISOString().slice(0, 10);

  return {
    company: a.companyProfile.name,
    role: a.classification?.role ?? "data_fiduciary",
    roleLabel: ROLE_LABEL[a.classification?.role ?? "data_fiduciary"],
    rationale: a.classification?.rationale ?? "",
    generatedAt: new Date(),
    aiGenerated: a.items.some((i) => i.aiGenerated),
    executiveSummary: a.executiveSummary ?? null,
    roadmap,
    benchmark,
    reviewDueDate,
    frameworks: a.frameworkScores.map((fs) => ({
      key: fs.framework.key,
      name: fs.framework.name,
      score: fs.score,
      maturity: MATURITY_LABEL[fs.maturityLevel],
    })),
    readiness: a.readinessScore,
    maturityLabel: MATURITY_LABEL[a.maturityLevel],
    effort: a.effortLevel,
    estimatedDays: a.estimatedDays,
    budgetBand: a.budgetBand,
    counts: {
      controls: grouped.length,
      questions: a.items.length,
      implemented,
      partial,
      notImplemented,
      na,
      openGaps,
      blocked: a.blockedCount,
      evidence,
    },
    controls,
    gaps,
    topRisks,
    actionPlan,
    remediation: remediationRows.map((r) => ({
      title: r.title,
      priority: r.priority,
      status: r.status,
      due: r.dueDate,
    })),
    ropa,
  };
}
