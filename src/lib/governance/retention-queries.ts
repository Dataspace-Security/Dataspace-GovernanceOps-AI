import { prisma } from "@/lib/prisma";
import type { RetentionScope, RetentionTrigger } from "@prisma/client";
import {
  eraseByDate,
  dueState,
  summarizeRetention,
  deriveSubjectState,
  matchPolicyForStore,
  type PolicyLike,
  type RetentionActionKind,
  type RetentionDueState,
  type RetentionSummary,
} from "./retention";

export type RetentionPolicyRow = {
  id: string;
  name: string;
  scope: RetentionScope;
  targetRef: string | null;
  periodDays: number;
  trigger: RetentionTrigger;
  legalHold: boolean;
  notes: string | null;
  createdAt: string;
};

/** All retention policies for an org — legal-holds first, then newest. */
export async function getRetentionPolicies(
  orgId: string,
): Promise<RetentionPolicyRow[]> {
  const rows = await prisma.retentionPolicy.findMany({
    where: { orgId },
    orderBy: [{ legalHold: "desc" }, { createdAt: "desc" }],
  });
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    scope: p.scope,
    targetRef: p.targetRef,
    periodDays: p.periodDays,
    trigger: p.trigger,
    legalHold: p.legalHold,
    notes: p.notes,
    createdAt: p.createdAt.toISOString().slice(0, 10),
  }));
}

// ── Due-for-erasure worklist (RET-3) ──────────────────────────────────────────
// The worklist enumerates the org's personal-data holdings (data stores), maps
// each to its effective retention policy, folds in the erase/extend/hold history
// from RetentionAction, and classifies each by erase-by date. Erasure is never
// automatic — a row stays in the worklist until an admin records an `erase`.

export type RetentionWorklistRow = {
  /** RetentionAction.subjectRef — the data store id this row tracks. */
  subjectRef: string;
  name: string;
  policyId: string | null;
  policyName: string | null;
  /** How the policy matched (or why retention is/ isn't tracked). */
  basis: string;
  periodDays: number | null;
  anchor: string | null;
  eraseBy: string | null;
  state: RetentionDueState;
  onHold: boolean;
  erased: boolean;
  categories: string[];
};

export type RetentionWorklist = {
  rows: RetentionWorklistRow[];
  summary: RetentionSummary;
};

const isoDay = (d: Date | null): string | null =>
  d ? d.toISOString().slice(0, 10) : null;

/**
 * Build the due-for-erasure worklist for an org as of `now`. Pure classification
 * is delegated to lib/governance/retention; this layer only joins the data.
 */
export async function getRetentionWorklist(
  orgId: string,
  now: Date,
): Promise<RetentionWorklist> {
  const [policyRows, stores, actions] = await Promise.all([
    prisma.retentionPolicy.findMany({
      where: { orgId },
      orderBy: [{ legalHold: "desc" }, { createdAt: "desc" }],
    }),
    prisma.dataStore.findMany({
      where: { orgId },
      include: { categories: true },
    }),
    prisma.retentionAction.findMany({
      where: { orgId },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const policies: PolicyLike[] = policyRows.map((p) => ({
    id: p.id,
    name: p.name,
    scope: p.scope,
    targetRef: p.targetRef,
    periodDays: p.periodDays,
    legalHold: p.legalHold,
  }));

  const actionsBySubject = new Map<
    string,
    { action: RetentionActionKind; at: Date }[]
  >();
  for (const a of actions) {
    const list = actionsBySubject.get(a.subjectRef) ?? [];
    list.push({ action: a.action as RetentionActionKind, at: a.createdAt });
    actionsBySubject.set(a.subjectRef, list);
  }

  const intermediate = stores.map((s) => {
    const categories = s.categories.map((c) => c.category);
    const policy = matchPolicyForStore({ id: s.id, categories }, policies);
    const periodDays = policy?.periodDays ?? s.retentionDays ?? null;
    const baseAnchor = s.oldestRecordAt ?? s.createdAt;

    const subj = deriveSubjectState(
      actionsBySubject.get(s.id) ?? [],
      baseAnchor,
    );
    const onHold = subj.onHold || (policy?.legalHold ?? false);
    const eraseBy = subj.erased ? null : eraseByDate(subj.anchor, periodDays);
    const state = subj.erased ? "none" : dueState(eraseBy, now, { onHold });

    const basis = policy
      ? policy.scope === "store"
        ? `Policy: ${policy.name} (this store)`
        : policy.scope === "category"
          ? `Policy: ${policy.name} (category)`
          : `Policy: ${policy.name} (org-wide)`
      : periodDays != null
        ? "Store retention period"
        : "No retention rule";

    return {
      row: {
        subjectRef: s.id,
        name: s.name,
        policyId: policy?.id ?? null,
        policyName: policy?.name ?? null,
        basis,
        periodDays,
        anchor: isoDay(subj.anchor),
        eraseBy: isoDay(eraseBy),
        state: state as RetentionDueState,
        onHold,
        erased: subj.erased,
        categories,
      } satisfies RetentionWorklistRow,
      eraseBy,
      onHold,
      erased: subj.erased,
    };
  });

  // Order: overdue → due_soon → ok/none → erased last; within a tier, soonest first.
  const rank: Record<RetentionDueState, number> = {
    overdue: 0,
    due_soon: 1,
    ok: 2,
    hold: 3,
    none: 4,
  };
  const rows = intermediate
    .sort((a, b) => {
      if (a.erased !== b.erased) return a.erased ? 1 : -1;
      const r = rank[a.row.state] - rank[b.row.state];
      if (r !== 0) return r;
      const at = a.eraseBy?.getTime() ?? Infinity;
      const bt = b.eraseBy?.getTime() ?? Infinity;
      return at - bt;
    })
    .map((i) => i.row);

  const summary = summarizeRetention(
    intermediate
      .filter((i) => !i.erased)
      .map((i) => ({ eraseBy: i.eraseBy, onHold: i.onHold })),
    now,
  );

  return { rows, summary };
}

/**
 * Lightweight counts for the Action Center / dashboard priorities. Reuses the
 * full worklist so the numbers always agree with the console.
 */
export async function getRetentionOverdueCounts(
  orgId: string,
  now: Date = new Date(),
): Promise<{ overdue: number; dueSoon: number }> {
  const { summary } = await getRetentionWorklist(orgId, now);
  return { overdue: summary.overdue, dueSoon: summary.dueSoon };
}
