import { describe, it, expect } from "vitest";
import {
  riskScore,
  riskBand,
  riskRollup,
  residualScore,
  riskAcceptanceRollup,
} from "./risk";
import { soaSummary, evidenceCoverage, type SoaEntryLite } from "./soa";
import { certificationReadiness, stage1Pct, stage2Pct } from "./readiness";
import { certificationForecast, FORECAST_DEFAULTS } from "./forecast";
import { isoRoadmap, nextMilestone } from "./roadmap";
import { ISO_27001_ANNEX_A } from "./catalog";

describe("iso/risk", () => {
  it("scores and bands likelihood × impact (clamped 1..5)", () => {
    expect(riskScore(2, 3)).toBe(6);
    expect(riskScore(9, 9)).toBe(25); // clamped
    expect(riskBand(4)).toBe("low");
    expect(riskBand(9)).toBe("medium");
    expect(riskBand(15)).toBe("high");
    expect(riskBand(20)).toBe("critical");
  });
  it("rolls up treatment coverage over open mitigate-risks", () => {
    const r = riskRollup([
      {
        likelihood: 5,
        impact: 5,
        treatment: "mitigate",
        controlCodes: ["A.8.2"],
        status: "open",
      },
      {
        likelihood: 3,
        impact: 3,
        treatment: "mitigate",
        controlCodes: [],
        status: "open",
      },
      {
        likelihood: 1,
        impact: 1,
        treatment: "accept",
        controlCodes: [],
        status: "accepted",
      },
    ]);
    expect(r.total).toBe(3);
    expect(r.open).toBe(2);
    expect(r.treatedWithControls).toBe(1);
    expect(r.untreated).toBe(1);
    expect(r.coveragePct).toBe(50);
    expect(r.byBand.critical).toBe(1);
  });
  it("residualScore is null until both residual values are recorded", () => {
    expect(residualScore(null, null)).toBeNull();
    expect(residualScore(2, null)).toBeNull();
    expect(residualScore(2, 3)).toBe(6);
    expect(residualScore(9, 9)).toBe(25); // clamped via riskScore
  });
  it("rolls up residual-risk acceptance over active risks only", () => {
    const a = riskAcceptanceRollup([
      // active + accepted (with residual)
      {
        status: "open",
        residualLikelihood: 2,
        residualImpact: 2,
        acceptedBy: "CISO",
      },
      // active + residual recorded but NOT accepted
      {
        status: "treated",
        residualLikelihood: 1,
        residualImpact: 3,
        acceptedBy: null,
      },
      // active, nothing recorded, not accepted
      {
        status: "open",
        residualLikelihood: null,
        residualImpact: null,
        acceptedBy: "",
      },
      // inactive (closed) — excluded entirely even though "accepted"
      {
        status: "closed",
        residualLikelihood: 1,
        residualImpact: 1,
        acceptedBy: "CISO",
      },
    ]);
    expect(a.active).toBe(3);
    expect(a.residualRecorded).toBe(2);
    expect(a.accepted).toBe(1);
    expect(a.needsAcceptance).toBe(2);
    expect(a.acceptancePct).toBe(Math.round((1 / 3) * 100));
  });
  it("does not count acceptance when the residual was never recorded", () => {
    // An owner "accepted" a risk whose residual is blank — meaningless for
    // clause 6.1.3 f, so it must still count as needing acceptance.
    const a = riskAcceptanceRollup([
      {
        status: "open",
        residualLikelihood: null,
        residualImpact: null,
        acceptedBy: "CISO",
      },
    ]);
    expect(a.active).toBe(1);
    expect(a.residualRecorded).toBe(0);
    expect(a.accepted).toBe(0);
    expect(a.needsAcceptance).toBe(1);
    expect(a.acceptancePct).toBe(0);
  });
  it("treats no active risks as vacuously 100% accepted", () => {
    const a = riskAcceptanceRollup([
      {
        status: "closed",
        residualLikelihood: null,
        residualImpact: null,
        acceptedBy: null,
      },
    ]);
    expect(a.active).toBe(0);
    expect(a.needsAcceptance).toBe(0);
    expect(a.acceptancePct).toBe(100);
  });
});

describe("iso/soa", () => {
  it("treats an empty SoA as 0% complete over all 93 controls", () => {
    const s = soaSummary([]);
    expect(s.total).toBe(93);
    expect(s.applicable).toBe(93);
    expect(s.completenessPct).toBe(0);
    expect(s.byTheme.reduce((n, t) => n + t.total, 0)).toBe(93);
  });
  it("computes completeness + implementation + exclusion validation", () => {
    const entries: SoaEntryLite[] = ISO_27001_ANNEX_A.map((c, i) => ({
      controlCode: c.code,
      applicable: i !== 0, // exclude the first control (with no justification)
      justification: i === 0 || i === 1 ? "" : "Selected per risk treatment.", // excluded[0] + one applicable[1] lack a justification
      status: i % 2 === 0 ? "implemented" : "planned",
    }));
    const s = soaSummary(entries);
    expect(s.excluded).toBe(1);
    expect(s.unjustifiedExclusions).toBe(1); // the excluded one has no justification
    expect(s.applicable).toBe(92);
    expect(s.justified).toBe(91); // one applicable lacks a justification
    expect(s.completenessPct).toBe(Math.round((91 / 92) * 100));
  });
  it("computes evidence coverage over applicable controls", () => {
    const cov = evidenceCoverage(
      ["A.5.1", "A.5.2", "A.8.8", "A.8.9"],
      new Set(["A.5.1", "A.8.8", "A.9.99"]), // A.9.99 not applicable → ignored
    );
    expect(cov.applicable).toBe(4);
    expect(cov.withEvidence).toBe(2);
    expect(cov.pct).toBe(50);
    expect(evidenceCoverage([], new Set()).pct).toBe(0);
  });
});

describe("iso/readiness", () => {
  it("gates Stage 1 on docs and Stage 2 on controls", () => {
    const low = certificationReadiness({
      clausePct: 0,
      annexPct: 0,
      soaPct: 0,
    });
    expect(low.overall).toBe(0);
    expect(low.stage1.ready).toBe(false);
    expect(low.band).toBe("not_ready");

    const docsReady = certificationReadiness({
      clausePct: 90,
      annexPct: 20,
      soaPct: 95,
    });
    expect(
      stage1Pct({ clausePct: 90, annexPct: 20, soaPct: 95 }),
    ).toBeGreaterThanOrEqual(75);
    expect(docsReady.stage1.ready).toBe(true);
    expect(docsReady.stage2.ready).toBe(false); // controls not implemented

    const full = certificationReadiness({
      clausePct: 95,
      annexPct: 95,
      soaPct: 95,
    });
    expect(full.stage2.ready).toBe(true);
    expect(full.band).toBe("ready");
    expect(
      stage2Pct({ clausePct: 95, annexPct: 95, soaPct: 95 }),
    ).toBeGreaterThanOrEqual(80);
  });
});

describe("iso/forecast", () => {
  it("returns 45/90/120 defaults with no data", () => {
    const f = certificationForecast({
      controlGaps: 0,
      clauseGaps: 0,
      soaGaps: 0,
      hasData: false,
    });
    expect(f.isDefault).toBe(true);
    expect(f.stage1Days).toBe(FORECAST_DEFAULTS.stage1);
    expect(f.certDays).toBe(FORECAST_DEFAULTS.cert);
  });
  it("orders stage1 ≤ stage2 ≤ cert from remaining work", () => {
    const f = certificationForecast({
      controlGaps: 40,
      clauseGaps: 10,
      soaGaps: 20,
      hasData: true,
    });
    expect(f.isDefault).toBe(false);
    expect(f.stage1Days).toBeLessThanOrEqual(f.stage2Days);
    expect(f.stage2Days).toBeLessThanOrEqual(f.certDays);
    expect(f.stage1Days).toBeGreaterThanOrEqual(14);
  });
});

describe("iso/roadmap", () => {
  it("marks the first incomplete milestone as current", () => {
    const m = isoRoadmap({
      scopeSet: true,
      riskDone: true,
      soaComplete: false,
      controlsImplementedPct: 10,
      internalAuditDone: false,
      managementReviewDone: false,
      certStage: "preparation",
    });
    expect(m).toHaveLength(9);
    expect(m[0].state).toBe("done"); // scope
    expect(m[1].state).toBe("done"); // risk
    expect(m[2].state).toBe("current"); // soa
    expect(m[3].state).toBe("todo");
    expect(nextMilestone(m)).toBe("SoA");
  });
  it("treats certified stage as fully done", () => {
    const m = isoRoadmap({
      scopeSet: true,
      riskDone: true,
      soaComplete: true,
      controlsImplementedPct: 100,
      internalAuditDone: true,
      managementReviewDone: true,
      certStage: "certified",
    });
    expect(m.every((x) => x.state === "done")).toBe(true);
    expect(nextMilestone(m)).toBeNull();
  });
});
