import { ISO_27001_ANNEX_A, ISO_THEME, type IsoTheme } from "@/lib/iso/catalog";
import { evidenceCoverage } from "@/lib/iso/soa";
import { evidenceFreshness, type Freshness } from "@/lib/iso/control-file";
import { getProvider } from "@/lib/connectors/registry";

/**
 * Pure transform powering the ISO Evidence Hub (/iso/evidence) — a single
 * org-wide view of every IsoControlEvidence reference across all Annex A
 * controls, enriched with control metadata (title/theme), SoA owner +
 * applicability, freshness and a human source label. No prisma / next imports
 * so it is unit-testable and client-importable.
 */

export type RawHubEvidence = {
  id: string;
  controlCode: string;
  label: string;
  url: string | null;
  note: string | null;
  source: string;
  reviewedAt: Date | null;
  validUntil: Date | null;
};

export type RawHubSoa = {
  controlCode: string;
  applicable: boolean;
  owner: string | null;
};

export type EvidenceHubRow = {
  id: string;
  controlCode: string;
  controlTitle: string;
  theme: IsoTheme;
  themeLabel: string;
  label: string;
  url: string | null;
  note: string | null;
  /** Raw source key: "manual" or a connector provider key (m365, jira, …). */
  source: string;
  /** Display label: "Manual" | provider label | the raw key as a fallback. */
  sourceLabel: string;
  /** SoA owner for the control ("" when none set). */
  owner: string;
  /** SoA applicability for the control (defaults true when no SoA row). */
  applicable: boolean;
  /** YYYY-MM-DD or null. */
  reviewedAt: string | null;
  /** YYYY-MM-DD or null. */
  validUntil: string | null;
  freshness: Freshness;
};

export type EvidenceFacet = { key: string; label: string; count: number };

export type EvidenceMissingControl = {
  code: string;
  title: string;
  theme: IsoTheme;
  themeLabel: string;
  owner: string;
};

export type EvidenceHub = {
  rows: EvidenceHubRow[];
  kpis: {
    totalEvidence: number;
    applicableControls: number;
    controlsWithEvidence: number;
    coveragePct: number;
    current: number;
    expiring: number;
    expired: number;
    none: number;
    /** expired + expiring — needs attention before an audit. */
    stale: number;
    ownedControls: number;
    controlsMissingEvidence: number;
  };
  /** Distinct evidence sources present, with counts (for the source filter). */
  sources: EvidenceFacet[];
  /** Distinct Annex A themes present in evidence, with counts. */
  themes: EvidenceFacet[];
  /** Applicable controls that carry no evidence yet (the gap list). */
  missing: EvidenceMissingControl[];
};

const isoDay = (d: Date | null): string | null =>
  d ? d.toISOString().slice(0, 10) : null;

/** "manual" → "Manual"; a connector key → its registry label; else the key. */
export function sourceLabel(source: string): string {
  if (source === "manual") return "Manual";
  return getProvider(source)?.label ?? source;
}

/** Fallback theme for a control code not found in the catalog (defensive). */
function themeFromCode(code: string): IsoTheme {
  if (code.startsWith("A.6")) return "people";
  if (code.startsWith("A.7")) return "physical";
  if (code.startsWith("A.8")) return "technological";
  return "organizational";
}

/** Stale-first ordering: expired → expiring → no-expiry → current. */
const FRESHNESS_RANK: Record<Freshness, number> = {
  expired: 0,
  expiring: 1,
  none: 2,
  current: 3,
};

export function buildEvidenceHub(
  evidence: RawHubEvidence[],
  soa: RawHubSoa[],
  now: Date,
): EvidenceHub {
  const annexByCode = new Map(ISO_27001_ANNEX_A.map((c) => [c.code, c]));
  const soaByCode = new Map(soa.map((s) => [s.controlCode, s]));
  const applicableOf = (code: string) =>
    soaByCode.get(code)?.applicable ?? true;
  const ownerOf = (code: string) => (soaByCode.get(code)?.owner ?? "").trim();

  const rows: EvidenceHubRow[] = evidence.map((ev) => {
    const ctl = annexByCode.get(ev.controlCode);
    const theme = ctl?.theme ?? themeFromCode(ev.controlCode);
    return {
      id: ev.id,
      controlCode: ev.controlCode,
      controlTitle: ctl?.title ?? ev.controlCode,
      theme,
      themeLabel: ISO_THEME[theme].label,
      label: ev.label,
      url: ev.url,
      note: ev.note,
      source: ev.source,
      sourceLabel: sourceLabel(ev.source),
      owner: ownerOf(ev.controlCode),
      applicable: applicableOf(ev.controlCode),
      reviewedAt: isoDay(ev.reviewedAt),
      validUntil: isoDay(ev.validUntil),
      freshness: evidenceFreshness(ev.validUntil, now),
    };
  });

  rows.sort(
    (a, b) =>
      FRESHNESS_RANK[a.freshness] - FRESHNESS_RANK[b.freshness] ||
      a.controlCode.localeCompare(b.controlCode) ||
      a.label.localeCompare(b.label),
  );

  // Coverage + ownership over the applicable Annex A set.
  const applicableCodes = ISO_27001_ANNEX_A.filter((c) =>
    applicableOf(c.code),
  ).map((c) => c.code);
  const codesWithEvidence = new Set(evidence.map((e) => e.controlCode));
  const cov = evidenceCoverage(applicableCodes, codesWithEvidence);
  const ownedControls = applicableCodes.filter((c) => ownerOf(c)).length;

  // Freshness tally from the enriched rows.
  const tally = { current: 0, expiring: 0, expired: 0, none: 0 };
  for (const r of rows) tally[r.freshness] += 1;
  const stale = tally.expired + tally.expiring;

  // Gap list: applicable controls with no evidence.
  const missing: EvidenceMissingControl[] = ISO_27001_ANNEX_A.filter(
    (c) => applicableOf(c.code) && !codesWithEvidence.has(c.code),
  ).map((c) => ({
    code: c.code,
    title: c.title,
    theme: c.theme,
    themeLabel: ISO_THEME[c.theme].label,
    owner: ownerOf(c.code),
  }));

  // Facets (counts over the evidence rows).
  const sourceCounts = new Map<string, number>();
  const themeCounts = new Map<IsoTheme, number>();
  for (const r of rows) {
    sourceCounts.set(r.source, (sourceCounts.get(r.source) ?? 0) + 1);
    themeCounts.set(r.theme, (themeCounts.get(r.theme) ?? 0) + 1);
  }
  const sources: EvidenceFacet[] = Array.from(sourceCounts, ([key, count]) => ({
    key,
    label: sourceLabel(key),
    count,
  })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  const themes: EvidenceFacet[] = Array.from(themeCounts, ([key, count]) => ({
    key,
    label: ISO_THEME[key].label,
    count,
  })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  return {
    rows,
    kpis: {
      totalEvidence: evidence.length,
      applicableControls: cov.applicable,
      controlsWithEvidence: cov.withEvidence,
      coveragePct: cov.pct,
      current: tally.current,
      expiring: tally.expiring,
      expired: tally.expired,
      none: tally.none,
      stale,
      ownedControls,
      controlsMissingEvidence: missing.length,
    },
    sources,
    themes,
    missing,
  };
}
