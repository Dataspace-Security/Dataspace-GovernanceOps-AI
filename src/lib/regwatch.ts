// Regulatory Watch — pure impact logic (no DB, no AI). Given the regulatory
// update feed, the frameworks an org has in scope, and the controls the org has
// actually assessed, work out how many of the org's controls are impacted and
// whether a re-assessment is warranted. The DB layer maps Prisma rows to these
// shapes and persists nothing here.

export type RegUpdate = {
  id: string;
  frameworkKey: string;
  publishedAt: Date;
  impactedControlIds: string[];
};

export type RegImpact = {
  /** Updates whose framework is in the org's scope. */
  relevantUpdates: number;
  /** Unique org controls impacted by any relevant update. */
  impactedControlIds: string[];
  impactedControlCount: number;
  /** Relevant updates published strictly after the org's last assessment. */
  newSinceLastAssessment: number;
  /** Impacted org-control count, per framework key. */
  byFramework: Record<string, number>;
};

/**
 * Summarise the regulatory impact for one org. Only updates for in-scope
 * frameworks count, and only impacted controls the org has actually assessed
 * (`orgControlIds`) are tallied — so the number reflects the org's real exposure.
 * Pure and reentrant.
 */
export function summarizeImpact(
  updates: RegUpdate[],
  inScopeFrameworkKeys: string[],
  orgControlIds: string[],
  lastAssessedAt?: Date | null,
): RegImpact {
  const inScope = new Set(inScopeFrameworkKeys);
  const orgControls = new Set(orgControlIds);

  const relevant = updates.filter((u) => inScope.has(u.frameworkKey));

  const impacted = new Set<string>();
  const byFrameworkSets = new Map<string, Set<string>>();
  let newSinceLastAssessment = 0;

  for (const u of relevant) {
    const hits = u.impactedControlIds.filter((id) => orgControls.has(id));
    if (hits.length === 0) continue;

    for (const id of hits) impacted.add(id);

    const fwSet = byFrameworkSets.get(u.frameworkKey) ?? new Set<string>();
    for (const id of hits) fwSet.add(id);
    byFrameworkSets.set(u.frameworkKey, fwSet);

    if (lastAssessedAt && u.publishedAt.getTime() > lastAssessedAt.getTime()) {
      newSinceLastAssessment++;
    }
  }

  const byFramework: Record<string, number> = {};
  for (const [k, set] of byFrameworkSets) byFramework[k] = set.size;

  return {
    relevantUpdates: relevant.length,
    impactedControlIds: [...impacted],
    impactedControlCount: impacted.size,
    newSinceLastAssessment,
    byFramework,
  };
}

/** Whether the org should re-assess: a relevant update landed after last assessment. */
export function needsReassessment(impact: RegImpact): boolean {
  return impact.newSinceLastAssessment > 0;
}

// ── Per-org acknowledgement state ─────────────────────────────

export type AckState = "acknowledge" | "snooze" | "dismiss";
export type RegAck = { ackState: AckState; snoozedUntil: Date | null };

/**
 * Whether an update is hidden from the org's feed/impact given its ack state.
 * Dismissed updates are always hidden; snoozed updates are hidden until their
 * snooze expires; acknowledged (or un-acked) updates are never hidden. Pure —
 * `now` is injected so snooze-expiry is deterministically testable.
 */
export function isHidden(ack: RegAck | null | undefined, now: Date): boolean {
  if (!ack) return false;
  if (ack.ackState === "dismiss") return true;
  if (ack.ackState === "snooze") {
    return !!ack.snoozedUntil && ack.snoozedUntil.getTime() > now.getTime();
  }
  return false;
}
