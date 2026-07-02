import { describe, it, expect } from "vitest";
import {
  auditPlanFallback,
  AUDIT_AREAS,
  type AuditPlanInput,
} from "./audit-plan";

const base: AuditPlanInput = {
  year: 2027,
  clausePct: 90,
  themeCoverage: [
    { label: "Organizational", implementedPct: 90 },
    { label: "People", implementedPct: 90 },
    { label: "Physical", implementedPct: 90 },
    { label: "Technological", implementedPct: 90 },
  ],
  openNonconformities: 0,
  mockWeakAreas: [],
};

describe("auditPlanFallback", () => {
  it("plans one audit per canonical area, covering the whole ISMS", () => {
    const draft = auditPlanFallback(base);
    expect(draft.audits).toHaveLength(AUDIT_AREAS.length);
    expect(new Set(draft.audits.map((a) => a.area))).toEqual(
      new Set(AUDIT_AREAS.map((a) => a.key)),
    );
    expect(draft.year).toBe(2027);
    expect(draft.objective).toContain("2027");
    expect(draft.objective).toContain("9.2");
  });

  it("schedules audits across the year in ascending months", () => {
    const months = auditPlanFallback(base).audits.map((a) => a.targetMonth);
    for (const m of months) {
      expect(m).toBeGreaterThanOrEqual(1);
      expect(m).toBeLessThanOrEqual(12);
    }
    // strictly ascending (spread quarterly)
    for (let i = 1; i < months.length; i++) {
      expect(months[i]).toBeGreaterThan(months[i - 1]);
    }
  });

  it("bands priority from conformance/coverage and orders weakest first", () => {
    const draft = auditPlanFallback({
      ...base,
      clausePct: 30, // ISMS → high
      themeCoverage: [
        { label: "Organizational", implementedPct: 95 }, // low
        { label: "People", implementedPct: 40 }, // people&physical avg low → high
        { label: "Physical", implementedPct: 40 },
        { label: "Technological", implementedPct: 70 }, // medium
      ],
    });
    const byArea = Object.fromEntries(draft.audits.map((a) => [a.area, a]));
    expect(byArea.isms.priority).toBe("high");
    expect(byArea.people_physical.priority).toBe("high");
    expect(byArea.tech.priority).toBe("medium");
    expect(byArea.org.priority).toBe("low");
    // weakest (high) scheduled before low
    expect(byArea.isms.targetMonth).toBeLessThan(byArea.org.targetMonth);
  });

  it("treats an unassessed ISMS and open NCs as high priority", () => {
    const draft = auditPlanFallback({
      ...base,
      clausePct: null,
      openNonconformities: 2,
    });
    const isms = draft.audits.find((a) => a.area === "isms")!;
    expect(isms.priority).toBe("high");
    expect(isms.focusRationale).toContain("not been assessed");
    expect(isms.focusRationale).toContain("2 open");
  });

  it("bumps a low area to medium when nonconformities are open", () => {
    const draft = auditPlanFallback({
      ...base,
      clausePct: 95,
      openNonconformities: 1,
    });
    // ISMS would be low (95%) but NC bumps it to medium
    expect(draft.audits.find((a) => a.area === "isms")!.priority).toBe(
      "medium",
    );
  });

  it("flags missing theme coverage as a baseline audit", () => {
    const draft = auditPlanFallback({ ...base, themeCoverage: [] });
    const tech = draft.audits.find((a) => a.area === "tech")!;
    expect(tech.priority).toBe("medium");
    expect(tech.focusRationale).toContain("No Statement-of-Applicability");
    // every audit carries grounded scope + criteria
    expect(tech.scope).toContain("Annex A 8");
    expect(tech.criteria).toContain("ISO/IEC 27001:2022");
  });

  it("surfaces mock-audit weak areas in the ISMS rationale", () => {
    const draft = auditPlanFallback({
      ...base,
      mockWeakAreas: ["Improvement", "Performance evaluation"],
    });
    expect(
      draft.audits.find((a) => a.area === "isms")!.focusRationale,
    ).toContain("Improvement");
  });
});
