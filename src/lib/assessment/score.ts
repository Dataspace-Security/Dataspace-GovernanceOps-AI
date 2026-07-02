import type {
  CategoryScore,
  EngineControl,
  EngineItem,
  FrameworkScore,
  ItemStatus,
  MaturityLevel,
  ScoreResult,
} from "./types";

/** Per-status contribution to a control's score (na is excluded entirely). */
export function statusScore(status: ItemStatus): number | null {
  switch (status) {
    case "implemented":
      return 100;
    case "partial":
      return 50;
    case "not_implemented":
      return 0;
    case "na":
      return null;
  }
}

export function maturityFromScore(score: number): MaturityLevel {
  if (score < 20) return "L1_ad_hoc";
  if (score < 40) return "L2_developing";
  if (score < 60) return "L3_managed";
  if (score < 80) return "L4_measured";
  return "L5_optimized";
}

/**
 * Compute the 0..100 score for each control from its items. Returns `null` for a
 * control whose items are all N/A (or which has no applicable items) — such a
 * control is excluded from weighted aggregates.
 */
export function controlScores(
  controls: EngineControl[],
  items: EngineItem[],
): Map<string, number | null> {
  const byControl = new Map<string, number[]>();
  for (const it of items) {
    if (!it.applicable) continue;
    const s = statusScore(it.status);
    if (s === null) continue;
    const arr = byControl.get(it.controlId) ?? [];
    arr.push(s);
    byControl.set(it.controlId, arr);
  }
  const out = new Map<string, number | null>();
  for (const c of controls) {
    const arr = byControl.get(c.id);
    out.set(
      c.id,
      arr && arr.length
        ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length)
        : null,
    );
  }
  return out;
}

/** Weighted average of control scores (by riskWeight), ignoring N/A controls. */
function weightedAverage(
  controls: EngineControl[],
  scores: Map<string, number | null>,
): number {
  let num = 0;
  let den = 0;
  for (const c of controls) {
    const s = scores.get(c.id);
    if (s === null || s === undefined) continue;
    const w = Math.max(1, c.riskWeight);
    num += s * w;
    den += w;
  }
  return den === 0 ? 0 : Math.round(num / den);
}

/** Full scoring: overall, per-framework (crosswalk), per-category, maturity. */
export function scoreAssessment(
  controls: EngineControl[],
  items: EngineItem[],
  frameworkIds: string[],
): ScoreResult {
  const scores = controlScores(controls, items);
  const overall = weightedAverage(controls, scores);

  const perFramework: FrameworkScore[] = frameworkIds.map((fid) => {
    const fwControls = controls.filter((c) => c.frameworkIds.includes(fid));
    const score = weightedAverage(fwControls, scores);
    return { frameworkId: fid, score, maturityLevel: maturityFromScore(score) };
  });

  const categories = [...new Set(controls.map((c) => c.category))].sort();
  const perCategory: CategoryScore[] = categories.map((category) => {
    const catControls = controls.filter((c) => c.category === category);
    return { category, score: weightedAverage(catControls, scores) };
  });

  let applicableItems = 0;
  let implementedItems = 0;
  let openGaps = 0;
  for (const it of items) {
    if (!it.applicable || it.status === "na") continue;
    applicableItems++;
    if (it.status === "implemented") implementedItems++;
    if (it.status === "not_implemented" || it.status === "partial") openGaps++;
  }

  return {
    overall,
    readinessScore: overall,
    maturityLevel: maturityFromScore(overall),
    perFramework,
    perCategory,
    applicableItems,
    implementedItems,
    openGaps,
  };
}
