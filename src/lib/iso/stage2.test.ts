import { describe, it, expect } from "vitest";
import {
  stage2Checklist,
  STAGE2_IMPLEMENTED_THRESHOLD,
  STAGE2_EVIDENCE_THRESHOLD,
  type Stage2Input,
} from "./stage2";

const ready: Stage2Input = {
  stage1Ready: true,
  stage1Passed: 8,
  stage1Total: 8,
  implementedPct: 95,
  evidenceCoveragePct: 85,
  staleEvidence: 0,
  ownedControls: 91,
  applicableControls: 91,
  openNonconformities: 0,
  risksNeedingAcceptance: 0,
  monitoringPerformed: true,
};

describe("stage2Checklist", () => {
  it("a documentation-only org (Stage 1 not done, nothing implemented) fails the real gates", () => {
    const r = stage2Checklist({
      stage1Ready: false,
      stage1Passed: 3,
      stage1Total: 8,
      implementedPct: 0,
      evidenceCoveragePct: 0,
      staleEvidence: 0,
      ownedControls: 0,
      applicableControls: 91,
      openNonconformities: 0,
      risksNeedingAcceptance: 0,
      monitoringPerformed: false,
    });
    expect(r.total).toBe(8);
    expect(r.ready).toBe(false);
    const failing = new Set(
      r.items.filter((i) => i.status === "fail").map((i) => i.key),
    );
    // Every gate fails: evidence-current, nonconformities-closed and
    // residual-risk-accepted must not pass vacuously on an org with no
    // evidence, no audit and no risks.
    expect(failing).toEqual(
      new Set([
        "stage1-complete",
        "controls-implemented",
        "evidence-coverage",
        "evidence-current",
        "ownership-complete",
        "nonconformities-closed",
        "residual-risk-accepted",
        "monitoring-performed",
      ]),
    );
    expect(r.passed).toBe(0);
  });

  it("a fully operating ISMS passes every gate and is ready", () => {
    const r = stage2Checklist(ready);
    expect(r.passed).toBe(8);
    expect(r.blockers).toBe(0);
    expect(r.ready).toBe(true);
  });

  it("implementation + evidence thresholds are hard boundaries", () => {
    const impl = stage2Checklist({
      ...ready,
      implementedPct: STAGE2_IMPLEMENTED_THRESHOLD - 1,
    });
    expect(
      impl.items.find((i) => i.key === "controls-implemented")!.status,
    ).toBe("fail");

    const ev = stage2Checklist({
      ...ready,
      evidenceCoveragePct: STAGE2_EVIDENCE_THRESHOLD - 1,
    });
    expect(ev.items.find((i) => i.key === "evidence-coverage")!.status).toBe(
      "fail",
    );
  });

  it("stale evidence and open nonconformities are blockers", () => {
    const r = stage2Checklist({
      ...ready,
      staleEvidence: 2,
      openNonconformities: 1,
    });
    expect(r.items.find((i) => i.key === "evidence-current")!.status).toBe(
      "fail",
    );
    expect(
      r.items.find((i) => i.key === "nonconformities-closed")!.status,
    ).toBe("fail");
  });

  it("ownership requires full coverage and a non-empty applicable set", () => {
    expect(
      stage2Checklist({
        ...ready,
        ownedControls: 90,
        applicableControls: 91,
      }).items.find((i) => i.key === "ownership-complete")!.status,
    ).toBe("fail");
    // Edge: no applicable controls cannot count as "fully owned".
    expect(
      stage2Checklist({
        ...ready,
        ownedControls: 0,
        applicableControls: 0,
      }).items.find((i) => i.key === "ownership-complete")!.status,
    ).toBe("fail");
  });

  it("unaccepted residual risk is an effectiveness blocker (clause 6.1.3 f)", () => {
    const r = stage2Checklist({ ...ready, risksNeedingAcceptance: 2 });
    const gate = r.items.find((i) => i.key === "residual-risk-accepted")!;
    expect(gate.status).toBe("fail");
    expect(gate.group).toBe("Effectiveness");
    expect(gate.detail).toContain("2 active risks");
    expect(r.ready).toBe(false);
  });

  it("no recorded monitoring results is an effectiveness blocker (clause 9.1)", () => {
    const r = stage2Checklist({ ...ready, monitoringPerformed: false });
    const gate = r.items.find((i) => i.key === "monitoring-performed")!;
    expect(gate.status).toBe("fail");
    expect(gate.group).toBe("Effectiveness");
    expect(r.ready).toBe(false);
  });

  it("every item carries a fix link and a valid group", () => {
    for (const i of stage2Checklist(ready).items) {
      expect(i.fixHref.startsWith("/iso/")).toBe(true);
      expect(["Prerequisite", "Implementation", "Effectiveness"]).toContain(
        i.group,
      );
    }
  });
});
