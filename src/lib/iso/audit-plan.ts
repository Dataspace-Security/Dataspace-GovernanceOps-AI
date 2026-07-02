// Pure ISO internal-audit programme planner (no DB/auth imports). Drafts a
// risk-prioritized annual audit programme (clause 9.2.2): a set of planned
// audits covering the whole ISMS over the year, scheduled earliest where
// current conformance / control coverage is weakest. The deterministic builder
// is the source of truth for structure, scope, criteria and months; an LLM may
// only refine the prose rationale (see ai.ts draftAuditPlan).

export type AuditPriority = "high" | "medium" | "low";

/** The canonical audit areas that, together, cover the whole ISMS over a cycle. */
export const AUDIT_AREAS = [
  {
    key: "isms",
    title: "ISMS management-system audit",
    clauses: "Clauses 4–10",
    /** Annex A theme labels (from the SoA) that drive this area's priority. */
    themes: [] as string[],
  },
  {
    key: "org",
    title: "Annex A organizational controls audit",
    clauses: "Clause 8.1; Annex A 5",
    themes: ["Organizational"],
  },
  {
    key: "people_physical",
    title: "Annex A people & physical controls audit",
    clauses: "Annex A 6, 7",
    themes: ["People", "Physical"],
  },
  {
    key: "tech",
    title: "Annex A technological controls audit",
    clauses: "Annex A 8",
    themes: ["Technological"],
  },
] as const;

export type AuditAreaKey = (typeof AUDIT_AREAS)[number]["key"];

export type AuditPlanInput = {
  year: number;
  /** Overall ISMS clause 4–10 conformance (0..100); null when not assessed. */
  clausePct: number | null;
  /** Per-theme Annex A coverage from the SoA. */
  themeCoverage: { label: string; implementedPct: number }[];
  openNonconformities: number;
  /** Weakest mock-audit area labels (clause 9.2 rehearsal), if any. */
  mockWeakAreas: string[];
};

export type PlannedAudit = {
  area: AuditAreaKey;
  title: string;
  scope: string;
  criteria: string;
  focusRationale: string;
  /** 1..12 — the month the audit is scheduled within the year. */
  targetMonth: number;
  priority: AuditPriority;
};

export type AuditProgrammeDraft = {
  year: number;
  objective: string;
  audits: PlannedAudit[];
};

const PRIORITY_RANK: Record<AuditPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

/** Band a 0..100 coverage/conformance value into an audit priority. */
function bandPct(pct: number | null): AuditPriority {
  if (pct == null) return "high"; // unassessed → audit early
  if (pct < 50) return "high";
  if (pct < 80) return "medium";
  return "low";
}

function bumpForNc(p: AuditPriority, openNc: number): AuditPriority {
  if (openNc <= 0) return p;
  return p === "low" ? "medium" : "high";
}

/** Even quarterly months for N audits scheduled across the year. */
function spreadMonths(n: number): number[] {
  if (n <= 0) return [];
  // Spread roughly evenly; first audit early (Q1), last before year-end.
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    out.push(Math.max(1, Math.min(12, Math.round(((i + 1) * 12) / (n + 1)))));
  }
  return out;
}

const CRITERIA =
  "ISO/IEC 27001:2022; the Statement of Applicability; the organisation's ISMS policies, procedures and records.";

function areaPriority(
  area: (typeof AUDIT_AREAS)[number],
  input: AuditPlanInput,
): { priority: AuditPriority; rationale: string } {
  if (area.key === "isms") {
    const base = bandPct(input.clausePct);
    const priority = bumpForNc(base, input.openNonconformities);
    const pctText =
      input.clausePct == null
        ? "Clause 4–10 conformance has not been assessed yet"
        : `Clause 4–10 conformance is ${input.clausePct}%`;
    const ncText =
      input.openNonconformities > 0
        ? `, with ${input.openNonconformities} open nonconformity(ies) to verify for effective corrective action`
        : "";
    const weakText =
      input.mockWeakAreas.length > 0
        ? ` Mock-audit weak areas: ${input.mockWeakAreas.slice(0, 3).join(", ")}.`
        : "";
    return {
      priority,
      rationale: `${pctText}${ncText}.${weakText}`,
    };
  }
  // Theme-backed areas: average coverage of the matching SoA themes.
  const themes = area.themes as readonly string[];
  const matched = input.themeCoverage.filter((t) => themes.includes(t.label));
  if (matched.length === 0) {
    return {
      priority: "medium",
      rationale: `No Statement-of-Applicability coverage recorded for ${area.themes.join(" / ")} controls — schedule a baseline audit.`,
    };
  }
  const avg = Math.round(
    matched.reduce((n, t) => n + t.implementedPct, 0) / matched.length,
  );
  const priority = bandPct(avg);
  const parts = matched
    .map((t) => `${t.label} ${t.implementedPct}%`)
    .join(", ");
  return {
    priority,
    rationale: `Annex A control implementation: ${parts} (avg ${avg}%).`,
  };
}

/** Deterministic programme draft grounded strictly in the supplied signals. */
export function auditPlanFallback(input: AuditPlanInput): AuditProgrammeDraft {
  const scored = AUDIT_AREAS.map((area) => {
    const { priority, rationale } = areaPriority(area, input);
    return { area, priority, rationale };
  });
  // Weakest (highest priority) first; stable within a priority band.
  const ordered = scored
    .map((s, i) => ({ ...s, i }))
    .sort(
      (a, b) =>
        PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.i - b.i,
    );
  const months = spreadMonths(ordered.length);
  const audits: PlannedAudit[] = ordered.map((s, idx) => ({
    area: s.area.key,
    title: s.area.title,
    scope: `${s.area.clauses}. Review applicable policies, procedures and records; sample evidence; interview control owners; confirm effectiveness.`,
    criteria: CRITERIA,
    focusRationale: s.rationale,
    targetMonth: months[idx],
    priority: s.priority,
  }));

  const highCount = audits.filter((a) => a.priority === "high").length;
  const objective =
    `Internal audit programme ${input.year} — verify the ISMS conforms to ISO/IEC 27001:2022 and the organisation's own requirements, and is effectively implemented and maintained (clause 9.2). ` +
    `The programme covers the full management system and all applicable Annex A control themes across the year` +
    (highCount > 0
      ? `, prioritising ${highCount} area(s) where current conformance or control coverage is weakest.`
      : `, with audit frequency reflecting the status and importance of each area.`);

  return { year: input.year, objective, audits };
}
