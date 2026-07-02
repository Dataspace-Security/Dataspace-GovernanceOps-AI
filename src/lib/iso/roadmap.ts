// Pure ISO Roadmap / Project Plan — derives the 9-milestone certification
// journey ("what happens next?") from the org's current state. Each milestone is
// done / current / todo; the first not-done milestone is the current one.

export type MilestoneState = "done" | "current" | "todo";

export type Milestone = {
  key: string;
  label: string;
  state: MilestoneState;
};

export type RoadmapState = {
  scopeSet: boolean;
  riskDone: boolean;
  soaComplete: boolean;
  /** % of applicable Annex A controls implemented (0..100). */
  controlsImplementedPct: number;
  internalAuditDone: boolean;
  managementReviewDone: boolean;
  /** Certification lifecycle stage. */
  certStage: string;
};

// Threshold for "Control Implementation" to count as done.
export const CONTROL_IMPL_THRESHOLD = 90;

const stageRank: Record<string, number> = {
  preparation: 0,
  stage1: 1,
  stage2: 2,
  certified: 3,
  surveillance: 3,
  recertification: 3,
};

export function isoRoadmap(s: RoadmapState): Milestone[] {
  const rank = stageRank[s.certStage] ?? 0;
  const done: { key: string; label: string; done: boolean }[] = [
    { key: "scope", label: "Scope", done: s.scopeSet },
    { key: "risk", label: "Risk Assessment", done: s.riskDone },
    { key: "soa", label: "SoA", done: s.soaComplete },
    {
      key: "controls",
      label: "Control Implementation",
      done: s.controlsImplementedPct >= CONTROL_IMPL_THRESHOLD,
    },
    {
      key: "internal_audit",
      label: "Internal Audit",
      done: s.internalAuditDone,
    },
    {
      key: "mgmt_review",
      label: "Management Review",
      done: s.managementReviewDone,
    },
    { key: "stage1", label: "Stage 1", done: rank >= 1 },
    { key: "stage2", label: "Stage 2", done: rank >= 2 },
    { key: "certification", label: "Certification", done: rank >= 3 },
  ];

  let currentAssigned = false;
  return done.map((m) => {
    if (m.done) return { key: m.key, label: m.label, state: "done" as const };
    if (!currentAssigned) {
      currentAssigned = true;
      return { key: m.key, label: m.label, state: "current" as const };
    }
    return { key: m.key, label: m.label, state: "todo" as const };
  });
}

/** Convenience: the next milestone label (or null when fully certified). */
export function nextMilestone(milestones: Milestone[]): string | null {
  return milestones.find((m) => m.state === "current")?.label ?? null;
}
