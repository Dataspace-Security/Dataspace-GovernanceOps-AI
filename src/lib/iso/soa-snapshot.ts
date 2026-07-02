/**
 * Pure logic for SoA version snapshots (the SoA is a controlled document — ISO
 * 27001 7.5). A snapshot captures the point-in-time SoA entries + summary; these
 * helpers diff a snapshot against the current SoA so changes since the baseline
 * are auditable. No prisma/next imports → unit-testable.
 */

/** Minimal SoA summary numbers persisted with each snapshot. */
export type SoaSnapshotSummary = {
  applicable: number;
  implemented: number;
  justified: number;
  completenessPct: number;
  implementedPct: number;
};

/** A single SoA control row as captured in a snapshot. */
export type SoaSnapshotEntry = {
  controlCode: string;
  applicable: boolean;
  status: string;
  justification: string;
  owner: string;
};

export type SoaSummaryDelta = {
  applicable: number;
  implemented: number;
  justified: number;
  completenessPct: number;
  implementedPct: number;
};

/** Current minus snapshot, per headline metric (positive = improved since). */
export function soaSummaryDelta(
  snapshot: SoaSnapshotSummary,
  current: SoaSnapshotSummary,
): SoaSummaryDelta {
  return {
    applicable: current.applicable - snapshot.applicable,
    implemented: current.implemented - snapshot.implemented,
    justified: current.justified - snapshot.justified,
    completenessPct: current.completenessPct - snapshot.completenessPct,
    implementedPct: current.implementedPct - snapshot.implementedPct,
  };
}

export type SoaControlChange = {
  controlCode: string;
  kind:
    | "made_applicable"
    | "made_excluded"
    | "status_changed"
    | "justification_changed";
  from: string;
  to: string;
};

export type SoaEntryDiff = {
  changes: SoaControlChange[];
  madeApplicable: number;
  madeExcluded: number;
  statusChanges: number;
  justificationChanges: number;
  /** True when nothing changed between snapshot and current. */
  identical: boolean;
};

const norm = (s: string | null | undefined) => (s ?? "").trim();

/**
 * Per-control diff between a snapshot and the current SoA. Reports applicability
 * flips, status changes, and justification edits for controls present in both.
 * Controls only in one side are surfaced as applicability changes when relevant.
 */
export function diffSoaEntries(
  snapshot: SoaSnapshotEntry[],
  current: SoaSnapshotEntry[],
): SoaEntryDiff {
  const prev = new Map(snapshot.map((e) => [e.controlCode, e]));
  const curr = new Map(current.map((e) => [e.controlCode, e]));
  const codes = new Set<string>([...prev.keys(), ...curr.keys()]);
  const changes: SoaControlChange[] = [];

  for (const code of [...codes].sort()) {
    const a = prev.get(code);
    const b = curr.get(code);
    const aApplicable = a?.applicable ?? false;
    const bApplicable = b?.applicable ?? false;

    if (aApplicable !== bApplicable) {
      changes.push({
        controlCode: code,
        kind: bApplicable ? "made_applicable" : "made_excluded",
        from: aApplicable ? "applicable" : "excluded",
        to: bApplicable ? "applicable" : "excluded",
      });
      continue; // applicability flip dominates; don't double-count its fields
    }

    if (!a || !b) continue;

    if (norm(a.status) !== norm(b.status)) {
      changes.push({
        controlCode: code,
        kind: "status_changed",
        from: a.status,
        to: b.status,
      });
    }
    if (norm(a.justification) !== norm(b.justification)) {
      changes.push({
        controlCode: code,
        kind: "justification_changed",
        from: norm(a.justification) ? "set" : "empty",
        to: norm(b.justification) ? "set" : "empty",
      });
    }
  }

  return {
    changes,
    madeApplicable: changes.filter((c) => c.kind === "made_applicable").length,
    madeExcluded: changes.filter((c) => c.kind === "made_excluded").length,
    statusChanges: changes.filter((c) => c.kind === "status_changed").length,
    justificationChanges: changes.filter(
      (c) => c.kind === "justification_changed",
    ).length,
    identical: changes.length === 0,
  };
}
