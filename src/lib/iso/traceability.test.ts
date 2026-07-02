import { describe, it, expect } from "vitest";
import {
  buildRiskControlTraceability,
  type RawTraceRisk,
  type RawTraceSoa,
} from "./traceability";

const risk = (over: Partial<RawTraceRisk>): RawTraceRisk => ({
  id: "r",
  title: "Risk",
  likelihood: 3,
  impact: 3,
  treatment: "mitigate",
  status: "open",
  controlCodes: [],
  ...over,
});

describe("buildRiskControlTraceability", () => {
  it("with no risks: every applicable control is an inclusion gap, risk coverage is 100%", () => {
    const t = buildRiskControlTraceability([], []);
    expect(t.kpis.applicableControls).toBe(93);
    expect(t.kpis.controlsWithRisk).toBe(0);
    expect(t.kpis.controlRiskCoveragePct).toBe(0);
    expect(t.controlsWithoutRisk).toHaveLength(93);
    // No open mitigate-risks → treatment coverage is vacuously 100%.
    expect(t.kpis.openMitigateRisks).toBe(0);
    expect(t.kpis.riskTreatmentCoveragePct).toBe(100);
    expect(t.untreatedRisks).toHaveLength(0);
  });

  it("maps risks to controls and flags both gap directions", () => {
    const soa: RawTraceSoa[] = [
      { controlCode: "A.5.10", applicable: false }, // excluded → not a gap
    ];
    const risks: RawTraceRisk[] = [
      risk({ id: "R1", title: "Phishing", controlCodes: ["A.5.1"] }), // treated
      risk({
        id: "R2",
        title: "No backups",
        likelihood: 5,
        impact: 5,
        controlCodes: [],
      }), // untreated mitigate
      risk({
        id: "R3",
        title: "Accepted minor",
        treatment: "accept",
        controlCodes: [],
      }), // not mitigate
      risk({
        id: "R4",
        title: "Closed legacy",
        status: "closed",
        controlCodes: [],
      }), // not open
    ];
    const t = buildRiskControlTraceability(risks, soa);

    // Control side: 93 - 1 excluded = 92 applicable; only A.5.1 is risk-linked.
    expect(t.kpis.applicableControls).toBe(92);
    expect(t.kpis.controlsWithRisk).toBe(1);
    expect(t.kpis.controlRiskCoveragePct).toBe(Math.round((1 / 92) * 100));
    const gapCodes = new Set(t.controlsWithoutRisk.map((c) => c.code));
    expect(gapCodes.has("A.5.1")).toBe(false); // linked
    expect(gapCodes.has("A.5.10")).toBe(false); // excluded
    expect(t.controlsWithoutRisk).toHaveLength(91);

    // Risk side: R1 + R2 are open mitigate; R1 has a control, R2 does not.
    expect(t.kpis.openMitigateRisks).toBe(2);
    expect(t.kpis.mitigateRisksWithControls).toBe(1);
    expect(t.kpis.untreatedRisks).toBe(1);
    expect(t.kpis.riskTreatmentCoveragePct).toBe(50);
    expect(t.untreatedRisks.map((r) => r.id)).toEqual(["R2"]);
    expect(t.untreatedRisks[0]).toMatchObject({
      title: "No backups",
      score: 25,
      band: "critical",
      treatment: "mitigate",
    });
  });

  it("counts distinct risks per control and dedupes repeated codes within a risk", () => {
    const risks: RawTraceRisk[] = [
      risk({ id: "R1", controlCodes: ["A.5.1", "A.5.1"] }), // dup within risk
      risk({ id: "R2", controlCodes: ["A.5.1"] }),
    ];
    const t = buildRiskControlTraceability(risks, []);
    // A.5.1 mapped by 2 distinct risks → it is NOT in the gap list.
    expect(t.controlsWithoutRisk.some((c) => c.code === "A.5.1")).toBe(false);
    expect(t.kpis.controlsWithRisk).toBe(1);
  });

  it("ignores non-catalog control codes for control coverage", () => {
    const risks: RawTraceRisk[] = [
      risk({ id: "R1", controlCodes: ["A.99.9"] }), // bogus code
    ];
    const t = buildRiskControlTraceability(risks, []);
    // No real applicable control becomes risk-linked.
    expect(t.kpis.controlsWithRisk).toBe(0);
    expect(t.kpis.controlRiskCoveragePct).toBe(0);
  });

  it("sorts control gaps by code and untreated risks by score desc", () => {
    const risks: RawTraceRisk[] = [
      risk({
        id: "low",
        title: "Low",
        likelihood: 1,
        impact: 1,
        controlCodes: [],
      }),
      risk({
        id: "high",
        title: "High",
        likelihood: 5,
        impact: 4,
        controlCodes: [],
      }),
    ];
    const t = buildRiskControlTraceability(risks, []);
    expect(t.untreatedRisks.map((r) => r.id)).toEqual(["high", "low"]);
    const codes = t.controlsWithoutRisk.map((c) => c.code);
    expect(codes).toEqual([...codes].sort((a, b) => a.localeCompare(b)));
  });
});
