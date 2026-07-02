import { describe, it, expect } from "vitest";
import { MR_INPUTS } from "./review";
import {
  buildManagementReviewInputs,
  type ManagementReviewSnapshot,
} from "./management-review-pack";

const base: ManagementReviewSnapshot = {
  readinessOverall: 62,
  readinessBand: "On track",
  stage1Passed: 6,
  stage1Total: 8,
  stage1Ready: false,
  stage2Passed: 2,
  stage2Total: 6,
  stage2Ready: false,
  soaCompletenessPct: 80,
  implementedPct: 55,
  clausePct: 70,
  riskOpen: 9,
  untreatedRisks: 2,
  riskTreatmentCoveragePct: 78,
  controlsWithoutRisk: 30,
  openNonconformities: 3,
  openMajorNonconformities: 1,
  auditsClosed: 1,
  auditsOpen: 1,
  openFindings: 4,
  reviewsHeld: 2,
  openReviewActions: 5,
  evidencePct: 64,
  staleEvidence: 7,
  ownedControls: 40,
  evidenceApplicable: 91,
  obligationsOverdue: 2,
  obligationsDue: 3,
  objectivesActive: 4,
  objectivesMeasurable: 3,
  objectivesAchieved: 1,
  objectivesAvgProgressPct: 45,
  objectivesOverdue: 1,
  measuresActive: 5,
  measuresWithResult: 4,
  measuresCurrentPct: 60,
  measuresOverdue: 1,
};

describe("buildManagementReviewInputs", () => {
  it("produces exactly the nine clause-9.3 inputs in order, each non-empty", () => {
    const out = buildManagementReviewInputs(base);
    expect(out.map((s) => s.key)).toEqual(MR_INPUTS.map((i) => i.key));
    for (const s of out) {
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.narrative.length).toBeGreaterThan(0);
    }
  });

  it("grounds narratives in the snapshot figures", () => {
    const byKey = new Map(
      buildManagementReviewInputs(base).map((s) => [s.key, s]),
    );
    expect(byKey.get("nonconformities")!.narrative).toContain("3");
    expect(byKey.get("nonconformities")!.narrative).toContain("major/high");
    // d.2 monitoring leads with the real 9.1 programme figures, control
    // performance kept as supporting context.
    expect(byKey.get("monitoring")!.narrative).toContain("5 active measures");
    expect(byKey.get("monitoring")!.narrative).toContain("55%");
    expect(byKey.get("monitoring")!.metrics).toContain(
      "Results within cadence: 60%",
    );
    // d.4 objectives leads with the real 6.2 objectives figures.
    expect(byKey.get("objectives")!.narrative).toContain(
      "4 active information security objectives",
    );
    expect(byKey.get("objectives")!.narrative).toContain("45%");
    expect(byKey.get("audit_results")!.narrative).toContain("4 open");
    expect(byKey.get("risk_status")!.narrative).toContain("78%");
    expect(byKey.get("prior_actions")!.metrics).toContain(
      "Open review actions: 5",
    );
  });

  it("handles a clean ISMS (no open items) with positive narratives", () => {
    const clean: ManagementReviewSnapshot = {
      ...base,
      stage1Ready: true,
      stage2Ready: true,
      stage1Passed: 8,
      stage2Passed: 6,
      openNonconformities: 0,
      openMajorNonconformities: 0,
      staleEvidence: 0,
      untreatedRisks: 0,
      controlsWithoutRisk: 0,
      obligationsOverdue: 0,
      openReviewActions: 0,
    };
    const byKey = new Map(
      buildManagementReviewInputs(clean).map((s) => [s.key, s]),
    );
    expect(byKey.get("nonconformities")!.narrative).toContain(
      "no open nonconformities",
    );
    expect(byKey.get("improvement")!.narrative).toContain(
      "No material gaps are outstanding",
    );
  });

  it("treats zero reviews as the first review", () => {
    const first = buildManagementReviewInputs({ ...base, reviewsHeld: 0 });
    expect(first.find((s) => s.key === "prior_actions")!.narrative).toContain(
      "first recorded management review",
    );
  });

  it("synthesises improvement opportunities from the worst gaps (Stage 1 first)", () => {
    const imp = buildManagementReviewInputs(base).find(
      (s) => s.key === "improvement",
    )!;
    expect(imp.narrative).toContain("Stage 1");
    // Stage 2 is not surfaced while Stage 1 is still incomplete.
    expect(imp.narrative).not.toContain("Stage 2 implementation");
  });
});
