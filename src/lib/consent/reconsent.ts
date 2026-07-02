/**
 * Sprint 32 — consent re-consent logic. A consent is "stale" when the data
 * principal's latest entry is a grant given against an older notice version
 * than the purpose's current version (a material notice change requires fresh,
 * informed consent under the DPDP Act). Pure + deterministic for testing.
 */

export type VersionedEntry = {
  subjectRef: string;
  purposeId: string;
  granted: boolean;
  noticeVersion: number;
  createdAt: Date;
};

export type StaleConsent = {
  subjectRef: string;
  purposeId: string;
  consentedVersion: number;
  currentVersion: number;
};

/** Latest entry per (subjectRef, purposeId) — version-aware. */
function latestPerSubjectPurpose(entries: VersionedEntry[]): VersionedEntry[] {
  const latest = new Map<string, VersionedEntry>();
  for (const e of entries) {
    const key = `${e.subjectRef}::${e.purposeId}`;
    const prev = latest.get(key);
    if (!prev || e.createdAt.getTime() > prev.createdAt.getTime()) {
      latest.set(key, e);
    }
  }
  return [...latest.values()];
}

/**
 * Subjects whose current consent is granted but against a notice version older
 * than the purpose's current version. `currentVersion` maps purposeId → version.
 */
export function staleConsents(
  entries: VersionedEntry[],
  currentVersion: Map<string, number>,
): StaleConsent[] {
  const out: StaleConsent[] = [];
  for (const e of latestPerSubjectPurpose(entries)) {
    if (!e.granted) continue;
    const current = currentVersion.get(e.purposeId) ?? 1;
    if (e.noticeVersion < current) {
      out.push({
        subjectRef: e.subjectRef,
        purposeId: e.purposeId,
        consentedVersion: e.noticeVersion,
        currentVersion: current,
      });
    }
  }
  return out;
}

/** Stale count per purpose, for per-purpose "re-consent due" badges. */
export function staleCountByPurpose(
  stale: StaleConsent[],
): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of stale) m.set(s.purposeId, (m.get(s.purposeId) ?? 0) + 1);
  return m;
}
