import { describe, it, expect } from "vitest";
import { buildComplianceReportPdf, REPORT_KINDS } from "./report-pdf";
import type { ReportModel } from "./report";

/** A fully-populated model so every section renders something. */
function richModel(): ReportModel {
  return {
    company: "Acme Broking — “Demo” Pvt Ltd", // curly quotes + em-dash exercise clean()
    role: "significant_data_fiduciary",
    roleLabel: "Significant Data Fiduciary",
    rationale: "Processes large volumes of sensitive personal data.",
    generatedAt: new Date("2026-06-15T00:00:00.000Z"),
    aiGenerated: true,
    executiveSummary:
      "The organisation has made measurable progress but several high-impact controls remain partially implemented.",
    roadmap: [
      {
        phase: 1,
        title: "Close critical gaps",
        focus: "Breach notification and security safeguards.",
        controlCodes: ["C1", "C2"],
      },
    ],
    benchmark: {
      industry: "Stock broking",
      avgReadiness: 61,
      p90: 84,
      sampleSize: 12,
    },
    reviewDueDate: "2026-09-04",
    frameworks: [
      {
        key: "dpdp",
        name: "Digital Personal Data Protection Act, 2023",
        score: 56,
        maturity: "L3 · Managed",
      },
    ],
    readiness: 56,
    maturityLabel: "L3 · Managed",
    effort: "med",
    estimatedDays: 180,
    budgetBand: "₹3L–₹8L",
    counts: {
      controls: 28,
      questions: 250,
      implemented: 120,
      partial: 37,
      notImplemented: 93,
      na: 0,
      openGaps: 130,
      blocked: 55,
      evidence: 4,
    },
    controls: [
      {
        code: "DP-01",
        title: "Reasonable Security Safeguards",
        category: "Security",
        reference: "S. 8",
        penalty: null,
        riskWeight: 5,
        score: 40,
        statusLabel: "Partial",
        recommendation: null,
        priority: "high",
        ownerRole: "Chief Information Security Officer",
        items: [
          {
            text: "Encryption at rest",
            status: "partial",
            statusLabel: "Partial",
            blocked: false,
            evidenceCount: 2,
            evidenceVerified: 1,
          },
        ],
      },
      {
        code: "DP-02",
        title: "Data Processor Agreements",
        category: "Vendors",
        reference: null,
        penalty: null,
        riskWeight: 4,
        score: null,
        statusLabel: "N/A",
        recommendation: null,
        priority: null,
        ownerRole: null,
        items: [],
      },
    ],
    gaps: [],
    topRisks: [
      {
        control: "Reasonable Security Safeguards",
        rating: "high",
        reference: "S. 8",
        reason: "Control only partially implemented",
      },
      {
        control: "Data Processor Agreements",
        rating: "med",
        reference: null,
        reason: "Control not implemented",
      },
    ],
    actionPlan: [
      {
        priority: "high",
        activity: "Implement encryption at rest across all data stores",
        ownerRole: "Chief Information Security Officer",
        dueInDays: 30,
        blocked: false,
      },
      {
        priority: "med",
        activity: "Sign data processor agreements",
        ownerRole: "Legal",
        dueInDays: 60,
        blocked: true,
      },
    ] as ReportModel["actionPlan"],
    remediation: [],
    ropa: [],
  };
}

/** A sparse model: 0% readiness, no frameworks, no risks, null estimator. */
function emptyModel(): ReportModel {
  const m = richModel();
  return {
    ...m,
    company: "New Co",
    readiness: 0,
    maturityLabel: "L1 · Ad hoc",
    aiGenerated: false,
    executiveSummary: null,
    roadmap: null,
    benchmark: null,
    reviewDueDate: null,
    frameworks: [],
    effort: null,
    estimatedDays: null,
    budgetBand: null,
    counts: {
      controls: 0,
      questions: 0,
      implemented: 0,
      partial: 0,
      notImplemented: 0,
      na: 0,
      openGaps: 0,
      blocked: 0,
      evidence: 0,
    },
    controls: [],
    topRisks: [],
    actionPlan: [] as ReportModel["actionPlan"],
  };
}

describe("buildComplianceReportPdf", () => {
  it("renders a valid, non-trivial PDF for every kind (rich data)", async () => {
    const m = richModel();
    for (const kind of REPORT_KINDS) {
      const bytes = await buildComplianceReportPdf(m, kind);
      expect(Buffer.from(bytes.slice(0, 5)).toString("latin1")).toBe("%PDF-");
      expect(bytes.length).toBeGreaterThan(1);
    }
  }, 30_000);

  it("handles a sparse model (0% readiness, no frameworks/risks/estimator) without throwing", async () => {
    const m = emptyModel();
    for (const kind of REPORT_KINDS) {
      const bytes = await buildComplianceReportPdf(m, kind);
      expect(Buffer.from(bytes.slice(0, 5)).toString("latin1")).toBe("%PDF-");
      expect(bytes.length).toBeGreaterThan(1);
    }
  }, 30_000);

  it("survives non-Latin-1 glyphs in company/budget/control text (clean())", async () => {
    // richModel() carries curly quotes, an em-dash and ₹ — none should throw.
    const bytes = await buildComplianceReportPdf(richModel(), "executive");
    expect(Buffer.from(bytes.slice(0, 5)).toString("latin1")).toBe("%PDF-");
  });
});
