/**
 * Pure ISO/IEC 27001 remediation-backlog logic (clause 10.1 corrective action /
 * continual improvement). Tasks are tracked on a kanban (todo → in_progress →
 * done) and can be seeded from the live ISMS gaps: failing Stage 1/2 readiness
 * gates, applicable Annex A controls that are not implemented, and open
 * nonconformities. The seed builder is pure so the dedup + mapping are testable;
 * the API persists only the candidates that don't already exist. No prisma/next
 * imports here.
 */

export const REMEDIATION_STATUSES = ["todo", "in_progress", "done"] as const;
export type RemediationStatus = (typeof REMEDIATION_STATUSES)[number];

export const REMEDIATION_PRIORITIES = ["low", "medium", "high"] as const;
export type RemediationPriority = (typeof REMEDIATION_PRIORITIES)[number];

export const REMEDIATION_SOURCES = [
  "manual",
  "soa_gap",
  "stage1",
  "stage2",
  "nonconformity",
] as const;
export type RemediationSource = (typeof REMEDIATION_SOURCES)[number];

export type RemediationLite = {
  status: string;
  dueDate: Date | null;
};

export type RemediationRollup = {
  total: number;
  todo: number;
  inProgress: number;
  done: number;
  /** Open (not done) tasks past their due date. */
  overdue: number;
  /** % of tasks done (100 when there are none). */
  donePct: number;
};

const isOpen = (status: string) => status !== "done";

export function remediationRollup(
  tasks: RemediationLite[],
  now: Date = new Date(),
): RemediationRollup {
  let todo = 0;
  let inProgress = 0;
  let done = 0;
  let overdue = 0;
  for (const t of tasks) {
    if (t.status === "done") done++;
    else if (t.status === "in_progress") inProgress++;
    else todo++;
    if (isOpen(t.status) && t.dueDate && t.dueDate.getTime() < now.getTime())
      overdue++;
  }
  return {
    total: tasks.length,
    todo,
    inProgress,
    done,
    overdue,
    donePct: tasks.length === 0 ? 100 : Math.round((done / tasks.length) * 100),
  };
}

export type SeedCandidate = {
  title: string;
  detail: string | null;
  source: RemediationSource;
  sourceRef: string;
  controlCode: string | null;
  priority: RemediationPriority;
};

export type SeedInput = {
  /** Failing Stage 1 gates: { key, label }. */
  stage1Blockers: { key: string; label: string }[];
  /** Failing Stage 2 gates: { key, label }. */
  stage2Blockers: { key: string; label: string }[];
  /** Applicable Annex A controls not yet implemented: { code, title }. */
  soaGaps: { code: string; title: string }[];
  /** Open nonconformities: { id, title, severity? }. */
  nonconformities: { id: string; title: string; severity?: string | null }[];
};

/**
 * Build the remediation candidates implied by the current ISMS gaps. Each
 * candidate has a stable (source, sourceRef) key so the caller can dedupe
 * against tasks that already exist. Priorities: nonconformities high (major) /
 * medium, Stage gates high, SoA gaps medium.
 */
export function seedCandidates(input: SeedInput): SeedCandidate[] {
  const out: SeedCandidate[] = [];
  for (const b of input.stage1Blockers) {
    out.push({
      title: `Stage 1: ${b.label}`,
      detail: "Close this Stage 1 (documentation) readiness gate.",
      source: "stage1",
      sourceRef: b.key,
      controlCode: null,
      priority: "high",
    });
  }
  for (const b of input.stage2Blockers) {
    out.push({
      title: `Stage 2: ${b.label}`,
      detail: "Close this Stage 2 (effectiveness) readiness gate.",
      source: "stage2",
      sourceRef: b.key,
      controlCode: null,
      priority: "high",
    });
  }
  for (const g of input.soaGaps) {
    out.push({
      title: `Implement ${g.code} — ${g.title}`,
      detail: "Applicable Annex A control is not yet implemented.",
      source: "soa_gap",
      sourceRef: g.code,
      controlCode: g.code,
      priority: "medium",
    });
  }
  for (const n of input.nonconformities) {
    const major = (n.severity ?? "").toLowerCase();
    out.push({
      title: `Nonconformity: ${n.title}`,
      detail: "Open nonconformity requiring corrective action (clause 10.1).",
      source: "nonconformity",
      sourceRef: n.id,
      controlCode: null,
      priority: major === "major" || major === "high" ? "high" : "medium",
    });
  }
  return out;
}
