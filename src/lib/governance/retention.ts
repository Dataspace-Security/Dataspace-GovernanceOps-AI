/**
 * Retention & auto-erasure pure logic (DPDP §8(7); RET-1).
 *
 * Pure + deterministic — no DB, no `new Date()` inside (callers pass `now`), so
 * the whole erasure lifecycle is unit-testable. The console / cron layer feeds
 * these helpers anchor dates (collection / last-activity) and retention periods.
 */

export type RetentionDueState = "ok" | "due_soon" | "overdue" | "hold" | "none";

const DAY_MS = 86_400_000;

/**
 * erase-by date = anchor + periodDays. Returns null when the anchor or a valid
 * (non-negative) period is missing — i.e. retention isn't computable yet.
 */
export function eraseByDate(
  anchor: Date | null | undefined,
  periodDays: number | null | undefined,
): Date | null {
  if (
    !anchor ||
    periodDays == null ||
    !Number.isFinite(periodDays) ||
    periodDays < 0
  ) {
    return null;
  }
  return new Date(anchor.getTime() + periodDays * DAY_MS);
}

/**
 * Classify a retention item against its erase-by date. A legal hold wins over
 * everything; with no erase-by date the item is "none" (untracked).
 */
export function dueState(
  eraseBy: Date | null,
  now: Date,
  opts: { soonDays?: number; onHold?: boolean } = {},
): RetentionDueState {
  if (opts.onHold) return "hold";
  if (!eraseBy) return "none";
  const ms = eraseBy.getTime() - now.getTime();
  if (ms < 0) return "overdue";
  if (ms <= (opts.soonDays ?? 30) * DAY_MS) return "due_soon";
  return "ok";
}

export type RetentionItemInput = { eraseBy: Date | null; onHold?: boolean };

export type RetentionSummary = {
  total: number;
  overdue: number;
  dueSoon: number;
  ok: number;
  onHold: number;
  /** No erase-by date yet (no retention period or no anchor). */
  untracked: number;
};

/** Roll a set of retention items up into a worklist summary. */
export function summarizeRetention(
  items: RetentionItemInput[],
  now: Date,
  soonDays = 30,
): RetentionSummary {
  const s: RetentionSummary = {
    total: items.length,
    overdue: 0,
    dueSoon: 0,
    ok: 0,
    onHold: 0,
    untracked: 0,
  };
  for (const it of items) {
    switch (dueState(it.eraseBy, now, { soonDays, onHold: it.onHold })) {
      case "overdue":
        s.overdue++;
        break;
      case "due_soon":
        s.dueSoon++;
        break;
      case "ok":
        s.ok++;
        break;
      case "hold":
        s.onHold++;
        break;
      default:
        s.untracked++;
    }
  }
  return s;
}

// ── Per-subject lifecycle derivation (RET-3) ──────────────────────────────────
// The erase/extend/hold/release decisions for one subject (a data store / record)
// are an append-only RetentionAction log. The worklist needs the subject's *live*
// state derived from that log + the base anchor — kept pure so it's unit-testable
// and identical between the console query and the cron sweep.

export type RetentionActionKind = "erase" | "extend" | "hold" | "release";

export type SubjectActionInput = { action: RetentionActionKind; at: Date };

export type SubjectRetentionState = {
  /** A legal/operational hold is active (latest of hold/release was a hold). */
  onHold: boolean;
  /** The subject's data has been erased (terminal, unless a later extend reopens it). */
  erased: boolean;
  /**
   * Effective erase-by anchor: the base anchor (collection / oldest-record date),
   * pushed forward to the latest `extend` decision so extending resets the clock.
   */
  anchor: Date | null;
};

/**
 * Derive a subject's live retention state from its action history + base anchor.
 * Actions need not be pre-sorted. Rules:
 *  - `hold` / `release` toggle `onHold`; the chronologically latest one wins.
 *  - `extend` re-anchors the erase-by clock to the extend time (latest extend wins,
 *    never earlier than the base anchor).
 *  - the subject is `erased` when the latest *terminal* decision (erase vs extend)
 *    is an `erase` — a subsequent `extend` reopens tracking.
 */
export function deriveSubjectState(
  actions: SubjectActionInput[],
  baseAnchor: Date | null,
): SubjectRetentionState {
  const sorted = [...actions].sort((a, b) => a.at.getTime() - b.at.getTime());
  let onHold = false;
  let anchor = baseAnchor;
  let latestTerminal: RetentionActionKind | null = null;

  for (const a of sorted) {
    switch (a.action) {
      case "hold":
        onHold = true;
        break;
      case "release":
        onHold = false;
        break;
      case "extend":
        if (!anchor || a.at.getTime() > anchor.getTime()) anchor = a.at;
        latestTerminal = "extend";
        break;
      case "erase":
        latestTerminal = "erase";
        break;
    }
  }

  return { onHold, erased: latestTerminal === "erase", anchor };
}

// ── Policy ↔ data-store matching (RET-3) ──────────────────────────────────────
// A data store inherits its retention rule from the most specific applicable
// policy. Kept pure so precedence is testable without the DB.

export type RetentionScopeLite = "category" | "store" | "purpose";

export type PolicyLike = {
  id: string;
  name: string;
  scope: RetentionScopeLite;
  targetRef: string | null;
  periodDays: number;
  legalHold: boolean;
};

/**
 * Resolve the effective retention policy for a data store. Precedence:
 *   1. a store-scoped policy targeting this store id,
 *   2. a category-scoped policy targeting one of the store's categories,
 *   3. an org-wide default — a category/purpose policy left with a null
 *      targetRef. A *store*-scoped policy with no target is a misconfiguration
 *      (it names no store) and is ignored here, so it can't silently impose its
 *      period or legal hold on every store.
 * Returns null when nothing applies (the store then falls back to its own
 * `retentionDays`, if any). `policies` should be passed in the caller's display
 * order so ties resolve deterministically (legal-hold first, then newest).
 */
export function matchPolicyForStore(
  store: { id: string; categories: string[] },
  policies: PolicyLike[],
): PolicyLike | null {
  const cats = new Set(store.categories);
  return (
    policies.find((p) => p.scope === "store" && p.targetRef === store.id) ??
    policies.find(
      (p) =>
        p.scope === "category" && p.targetRef != null && cats.has(p.targetRef),
    ) ??
    policies.find((p) => p.targetRef == null && p.scope !== "store") ??
    null
  );
}
