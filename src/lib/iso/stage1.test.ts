import { describe, it, expect } from "vitest";
import {
  stage1Checklist,
  STAGE1_CLAUSE_THRESHOLD,
  type Stage1Input,
} from "./stage1";

const ready: Stage1Input = {
  scopeSet: true,
  riskCount: 12,
  untreatedRisks: 0,
  soaApplicable: 91,
  soaCompletenessPct: 100,
  unjustifiedExclusions: 0,
  clausePct: 95,
  securityObjectivesSet: true,
  internalAuditDone: true,
  managementReviewDone: true,
};

describe("stage1Checklist", () => {
  it("a fresh org fails every gate", () => {
    const r = stage1Checklist({
      scopeSet: false,
      riskCount: 0,
      untreatedRisks: 0,
      soaApplicable: 0,
      soaCompletenessPct: 0,
      unjustifiedExclusions: 0,
      clausePct: 0,
      securityObjectivesSet: false,
      internalAuditDone: false,
      managementReviewDone: false,
    });
    // Every gate fails — including exclusions-justified and risk-treatment,
    // which must not pass vacuously on an empty SoA / empty risk register.
    expect(r.total).toBe(9);
    expect(r.passed).toBe(0);
    expect(r.blockers).toBe(9);
    expect(r.ready).toBe(false);
    const failing = new Set(
      r.items.filter((i) => i.status === "fail").map((i) => i.key),
    );
    expect(failing).toEqual(
      new Set([
        "scope",
        "risk-assessment",
        "soa-complete",
        "exclusions-justified",
        "clauses-documented",
        "security-objectives",
        "risk-treatment",
        "internal-audit",
        "management-review",
      ]),
    );
  });

  it("a fully prepared org passes all gates and is ready", () => {
    const r = stage1Checklist(ready);
    expect(r.passed).toBe(9);
    expect(r.blockers).toBe(0);
    expect(r.ready).toBe(true);
    expect(r.items.every((i) => i.status === "pass")).toBe(true);
  });

  it("clause threshold is a hard boundary", () => {
    const justUnder = stage1Checklist({
      ...ready,
      clausePct: STAGE1_CLAUSE_THRESHOLD - 1,
    });
    expect(
      justUnder.items.find((i) => i.key === "clauses-documented")!.status,
    ).toBe("fail");
    const exactly = stage1Checklist({
      ...ready,
      clausePct: STAGE1_CLAUSE_THRESHOLD,
    });
    expect(
      exactly.items.find((i) => i.key === "clauses-documented")!.status,
    ).toBe("pass");
  });

  it("an empty SoA fails completeness even at 100% (no applicable controls yet)", () => {
    const r = stage1Checklist({
      ...ready,
      soaApplicable: 0,
      soaCompletenessPct: 100,
    });
    expect(r.items.find((i) => i.key === "soa-complete")!.status).toBe("fail");
  });

  it("untreated risks and unjustified exclusions are blockers", () => {
    const r = stage1Checklist({
      ...ready,
      untreatedRisks: 3,
      unjustifiedExclusions: 2,
    });
    expect(r.items.find((i) => i.key === "risk-treatment")!.status).toBe(
      "fail",
    );
    expect(r.items.find((i) => i.key === "exclusions-justified")!.status).toBe(
      "fail",
    );
    expect(r.ready).toBe(false);
  });

  it("every item carries a fix link and a group", () => {
    const r = stage1Checklist(ready);
    for (const i of r.items) {
      expect(i.fixHref.startsWith("/iso/")).toBe(true);
      expect(["Documentation", "Operation"]).toContain(i.group);
    }
  });
});
