// Pure ISMS clause-conformance rollup (ISO/IEC 27001:2022 clauses 4–10).
// No DB/auth imports — takes already-loaded assessment items and computes the
// per-clause and overall conformance picture. Shared by the dashboard query and
// the assessment page so both agree on a single definition.

/** The seven mandatory management-system clauses (4–10). */
export const ISO_CLAUSE_TITLES: Record<number, string> = {
  4: "Context of the organisation",
  5: "Leadership",
  6: "Planning",
  7: "Support",
  8: "Operation",
  9: "Performance evaluation",
  10: "Improvement",
};

export const ISO_CLAUSE_ORDER = [4, 5, 6, 7, 8, 9, 10] as const;

export type ClauseItemLite = {
  /** Parent clause number 4..10 (parsed from the ISO-CL.<n>.<x> code). */
  clause: number;
  status: string;
  applicable: boolean;
};

export type ClauseGroup = {
  clause: number;
  label: string;
  total: number;
  implemented: number;
  partial: number;
  notImplemented: number;
  na: number;
  /** Conformance % for the clause: implemented full credit, partial half. */
  pct: number;
};

export type ClauseConformance = {
  /** Overall clause conformance 0..100 (partial = half credit). */
  overallPct: number;
  /** Applicable, in-scope items (na excluded). */
  scored: number;
  byClause: ClauseGroup[];
};

/** Parse the parent clause number from an `ISO-CL.6.1.2` style control code. */
export function clauseNumberFromCode(code: string): number | null {
  const m = /^ISO-CL\.(\d+)/.exec(code);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 4 && n <= 10 ? n : null;
}

function pct(implemented: number, partial: number, scored: number): number {
  if (scored <= 0) return 0;
  return Math.round((implemented * 100 + partial * 50) / scored);
}

/**
 * Roll up clause items into per-clause groups + an overall conformance %.
 * `na` items (and inapplicable items) are excluded from the scored denominator,
 * matching the assessment engine's half-credit treatment of partial.
 */
export function clauseConformance(items: ClauseItemLite[]): ClauseConformance {
  const acc = new Map<
    number,
    { total: number; implemented: number; partial: number; na: number }
  >();
  for (const cl of ISO_CLAUSE_ORDER) {
    acc.set(cl, { total: 0, implemented: 0, partial: 0, na: 0 });
  }

  for (const it of items) {
    if (!it.applicable) continue;
    const a = acc.get(it.clause);
    if (!a) continue;
    a.total++;
    if (it.status === "implemented") a.implemented++;
    else if (it.status === "partial") a.partial++;
    else if (it.status === "na") a.na++;
  }

  let totImplemented = 0;
  let totPartial = 0;
  let totScored = 0;
  const byClause: ClauseGroup[] = ISO_CLAUSE_ORDER.map((cl) => {
    const a = acc.get(cl)!;
    const scored = a.total - a.na;
    const notImplemented = scored - a.implemented - a.partial;
    totImplemented += a.implemented;
    totPartial += a.partial;
    totScored += scored;
    return {
      clause: cl,
      label: `${cl} · ${ISO_CLAUSE_TITLES[cl]}`,
      total: a.total,
      implemented: a.implemented,
      partial: a.partial,
      notImplemented: notImplemented > 0 ? notImplemented : 0,
      na: a.na,
      pct: pct(a.implemented, a.partial, scored),
    };
  }).filter((g) => g.total > 0);

  return {
    overallPct: pct(totImplemented, totPartial, totScored),
    scored: totScored,
    byClause,
  };
}
