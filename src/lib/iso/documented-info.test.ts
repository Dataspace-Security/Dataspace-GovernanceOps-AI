import { describe, it, expect } from "vitest";
import {
  documentedInfoChecklist,
  type DocumentedInfoInput,
} from "./documented-info";

const ready: DocumentedInfoInput = {
  scopeSet: true,
  riskCount: 12,
  soaAuthored: true,
  soaCompletenessPct: 100,
  objectivesSet: true,
  monitoringPerformed: true,
  internalAuditDone: true,
  managementReviewDone: true,
  evidenceWithEvidence: 40,
  competenceEvidenceRetained: true,
};

describe("iso/documented-info", () => {
  it("a fully documented ISMS holds every mandatory item", () => {
    const d = documentedInfoChecklist(ready);
    expect(d.total).toBe(10);
    expect(d.present).toBe(10);
    expect(d.completePct).toBe(100);
    expect(d.items.every((i) => i.present)).toBe(true);
    // every item carries a clause ref and an /iso fix link
    for (const i of d.items) {
      expect(i.clause.length).toBeGreaterThan(0);
      expect(i.fixHref.startsWith("/iso/")).toBe(true);
    }
  });

  it("a fresh org holds none and reports 0%", () => {
    const d = documentedInfoChecklist({
      scopeSet: false,
      riskCount: 0,
      soaAuthored: false,
      soaCompletenessPct: 0,
      objectivesSet: false,
      monitoringPerformed: false,
      internalAuditDone: false,
      managementReviewDone: false,
      evidenceWithEvidence: 0,
      competenceEvidenceRetained: false,
    });
    expect(d.present).toBe(0);
    expect(d.completePct).toBe(0);
  });

  it("clause 7.5 is an existence index: an authored-but-incomplete SoA still counts as held", () => {
    const byKey = new Map(
      documentedInfoChecklist({
        ...ready,
        soaAuthored: true,
        soaCompletenessPct: 60, // not yet fully justified — Stage 1's concern
        riskCount: 3,
      }).items.map((i) => [i.key, i]),
    );
    const soa = byKey.get("soa")!;
    expect(soa.present).toBe(true); // held, even though only 60% justified
    expect(soa.detail).toContain("60%"); // detail surfaces the completeness
    expect(byKey.get("rtp")!.present).toBe(true); // risks recorded → RTP exists
  });

  it("an unauthored SoA is not held regardless of the (meaningless) completeness %", () => {
    const soa = documentedInfoChecklist({
      ...ready,
      soaAuthored: false,
      soaCompletenessPct: 100,
    }).items.find((i) => i.key === "soa")!;
    expect(soa.present).toBe(false);
    expect(soa.detail).toContain("Author");
  });

  it("partial documentation rounds the completion %", () => {
    // 6 of 10 present (scope, risk-assessment, soa, rtp, competence, evidence)
    const d = documentedInfoChecklist({
      ...ready,
      objectivesSet: false,
      monitoringPerformed: false,
      internalAuditDone: false,
      managementReviewDone: false,
    });
    expect(d.present).toBe(6);
    expect(d.completePct).toBe(60); // round(6/10*100)
  });
});
