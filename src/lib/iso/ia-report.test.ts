import { describe, it, expect } from "vitest";
import {
  internalAuditReportFallback,
  iaFindingSummary,
  iaConclusion,
  type IaReportInput,
  type IaReportFindingInput,
} from "./ia-report";

const f = (
  type: string,
  status = "open",
  extra: Partial<IaReportFindingInput> = {},
): IaReportFindingInput => ({
  type,
  controlCode: null,
  description: "x",
  correction: null,
  rootCause: null,
  action: null,
  ownerRole: null,
  dueDate: null,
  status,
  ...extra,
});

const base: IaReportInput = {
  orgName: "Acme Corp",
  auditTitle: "Annex A.8 Technological controls audit",
  scope: "Annex A clause 8 controls across the Kolkata office",
  criteria: "ISO/IEC 27001:2022 Annex A.8 + SoA",
  auditorName: "R. Bose",
  conductedDate: "2026-05-10",
  auditStatus: "reporting",
  programmeYear: 2026,
  programmeObjective: "Audit the whole ISMS once before Stage 2",
  findings: [
    f("minor", "open", { controlCode: "A.8.8" }),
    f("observation", "closed"),
    f("opportunity", "verified"),
  ],
};

describe("iaFindingSummary", () => {
  it("counts by type and open/closed", () => {
    const s = iaFindingSummary(base.findings);
    expect(s).toMatchObject({
      total: 3,
      major: 0,
      minor: 1,
      observations: 1,
      opportunities: 1,
      open: 1, // only the minor is open
      closed: 2, // observation closed + opportunity verified
    });
  });

  it("empty → all zero", () => {
    expect(iaFindingSummary([])).toMatchObject({
      total: 0,
      open: 0,
      closed: 0,
    });
  });
});

describe("iaConclusion", () => {
  it("major → blocks certification", () => {
    const c = iaConclusion(iaFindingSummary([f("major"), f("minor")]));
    expect(c).toContain("does not yet fully conform");
    expect(c).toContain("1 major");
  });
  it("minor only → broadly conforms", () => {
    const c = iaConclusion(iaFindingSummary([f("minor")]));
    expect(c).toContain("broadly conforms");
  });
  it("no NC but findings → conforms", () => {
    const c = iaConclusion(iaFindingSummary([f("observation")]));
    expect(c).toContain("conforms to the audit criteria; no nonconformities");
  });
  it("no findings at all → clean", () => {
    const c = iaConclusion(iaFindingSummary([]));
    expect(c).toContain("no nonconformities, observations or opportunities");
  });
});

describe("internalAuditReportFallback", () => {
  it("builds a clause-ordered report grounded in the inputs", () => {
    const r = internalAuditReportFallback(base);
    expect(r.title).toBe(
      "Internal audit report — Annex A.8 Technological controls audit",
    );
    expect(r.sections.map((s) => s.key)).toEqual([
      "introduction",
      "objective_scope",
      "criteria",
      "results",
      "conclusion",
    ]);
    const byKey = Object.fromEntries(r.sections.map((s) => [s.key, s.body]));
    expect(byKey.introduction).toContain("2026 internal audit programme");
    expect(byKey.introduction).toContain("R. Bose");
    expect(byKey.objective_scope).toContain("Kolkata");
    expect(byKey.criteria).toContain("Annex A.8");
    expect(byKey.results).toContain("1 minor nonconformity");
    expect(byKey.conclusion).toContain("broadly conforms");
    expect(r.summary.open).toBe(1);
    expect(r.findings).toHaveLength(3);
  });

  it("degrades gracefully with no programme / criteria / auditor", () => {
    const r = internalAuditReportFallback({
      ...base,
      orgName: "",
      programmeYear: null,
      programmeObjective: null,
      criteria: null,
      auditorName: null,
      conductedDate: null,
      findings: [],
    });
    const byKey = Object.fromEntries(r.sections.map((s) => [s.key, s.body]));
    expect(r.title).toContain("Internal audit report");
    expect(byKey.introduction).toContain("the internal audit programme");
    expect(byKey.criteria).toContain("ISO/IEC 27001:2022");
    expect(byKey.conclusion).toContain("no nonconformities, observations");
  });
});
