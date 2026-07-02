// Pure CAPA / nonconformity rollup (ISO/IEC 27001:2022 clause 10).
// Normalises the two finding sources — internal audit findings (IsoAuditFinding,
// with a full CAPA lifecycle) and external/certification auditor findings
// (AuditFinding) — into one nonconformity log + rollup. No DB/auth imports.

export type CapaSource = "internal" | "external";

export type Nonconformity = {
  id: string;
  source: CapaSource;
  /** Annex A / clause reference, or "Management-system" when not control-specific. */
  ref: string;
  /** major | minor | observation | opportunity (internal) · low | medium | high (external). */
  classification: string;
  description: string;
  /** Raw per-source status string, shown verbatim. */
  status: string;
  /** True while corrective action is still outstanding. */
  isOpen: boolean;
  /** A major internal nonconformity or a high-severity external one — blocks cert. */
  isMajor: boolean;
  owner: string | null;
  /** Due date as YYYY-MM-DD, or null. */
  dueDate: string | null;
  /** Past due and still open. */
  overdue: boolean;
  createdAt: string;
};

/** Internal-audit finding shape (subset of IsoAuditFinding + parent audit title). */
export type InternalFindingLite = {
  id: string;
  controlCode: string | null;
  type: string; // major | minor | observation | opportunity
  description: string;
  ownerRole: string | null;
  dueDate: Date | null;
  status: string; // open | in_progress | verified | closed
  createdAt: Date;
};

/** External-auditor finding shape (subset of AuditFinding). */
export type ExternalFindingLite = {
  id: string;
  controlCode: string | null;
  severity: string; // low | medium | high
  status: string; // open | acknowledged | resolved
  title: string;
  detail: string;
  createdAt: Date;
};

const iso = (d: Date | null): string | null =>
  d ? d.toISOString().slice(0, 10) : null;

const internalOpen = (s: string) => s !== "verified" && s !== "closed";
const externalOpen = (s: string) => s !== "resolved";

function isOverdue(dueDate: Date | null, open: boolean, now: Date): boolean {
  if (!dueDate || !open) return false;
  return dueDate.getTime() < now.getTime();
}

export function normalizeInternal(
  f: InternalFindingLite,
  now: Date,
): Nonconformity {
  const isOpen = internalOpen(f.status);
  return {
    id: f.id,
    source: "internal",
    ref: f.controlCode || "Management-system",
    classification: f.type,
    description: f.description,
    status: f.status,
    isOpen,
    isMajor: f.type === "major" && isOpen,
    owner: f.ownerRole,
    dueDate: iso(f.dueDate),
    overdue: isOverdue(f.dueDate, isOpen, now),
    createdAt: iso(f.createdAt)!,
  };
}

export function normalizeExternal(f: ExternalFindingLite): Nonconformity {
  const isOpen = externalOpen(f.status);
  return {
    id: f.id,
    source: "external",
    ref: f.controlCode || "Management-system",
    classification: f.severity,
    description: f.title + (f.detail ? ` — ${f.detail}` : ""),
    status: f.status,
    isOpen,
    isMajor: f.severity === "high" && isOpen,
    owner: null,
    dueDate: null,
    overdue: false,
    createdAt: iso(f.createdAt)!,
  };
}

export type CapaRollup = {
  total: number;
  open: number;
  overdue: number;
  majorOpen: number;
  internal: number;
  external: number;
};

export function capaRollup(items: Nonconformity[]): CapaRollup {
  let open = 0;
  let overdue = 0;
  let majorOpen = 0;
  let internal = 0;
  let external = 0;
  for (const n of items) {
    if (n.isOpen) open++;
    if (n.overdue) overdue++;
    if (n.isMajor) majorOpen++;
    if (n.source === "internal") internal++;
    else external++;
  }
  return { total: items.length, open, overdue, majorOpen, internal, external };
}

/**
 * Merge both sources into one log, newest first, open items surfaced above
 * closed ones (so outstanding corrective action stays at the top).
 */
export function buildCapaLog(
  internal: InternalFindingLite[],
  external: ExternalFindingLite[],
  now: Date,
): Nonconformity[] {
  const merged = [
    ...internal.map((f) => normalizeInternal(f, now)),
    ...external.map((f) => normalizeExternal(f)),
  ];
  return merged.sort((a, b) => {
    if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
    return a.createdAt < b.createdAt ? 1 : -1;
  });
}
