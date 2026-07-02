// Pure Statement-of-Applicability lib. Merges the org's SoA rows against the
// full 93-control Annex A catalog so completeness reflects missing entries too.
import { ISO_27001_ANNEX_A, ISO_THEME, type IsoTheme } from "@/lib/iso/catalog";

export const SOA_STATUSES = [
  "planned",
  "in_progress",
  "implemented",
  "not_applicable",
] as const;
export type SoaStatus = (typeof SOA_STATUSES)[number];

export type SoaEntryLite = {
  controlCode: string;
  applicable: boolean;
  justification: string;
  status: string;
};

export type SoaThemeRollup = {
  theme: IsoTheme;
  label: string;
  total: number;
  applicable: number;
  justified: number;
  implemented: number;
};

export type SoaSummary = {
  total: number; // 93
  applicable: number;
  excluded: number;
  justified: number; // applicable controls with a justification
  implemented: number; // applicable controls marked implemented
  /** % of applicable controls that carry a justification (SoA completeness). */
  completenessPct: number;
  /** % of applicable controls marked implemented. */
  implementedPct: number;
  /** Excluded controls missing an exclusion justification (a validation gap). */
  unjustifiedExclusions: number;
  byTheme: SoaThemeRollup[];
};

/** Build the SoA summary by merging entries onto the 93-control catalog. */
export function soaSummary(entries: SoaEntryLite[]): SoaSummary {
  const byCode = new Map(entries.map((e) => [e.controlCode, e]));

  const themes: IsoTheme[] = [
    "organizational",
    "people",
    "physical",
    "technological",
  ];
  const themeAgg: Record<IsoTheme, SoaThemeRollup> = {
    organizational: blankTheme("organizational"),
    people: blankTheme("people"),
    physical: blankTheme("physical"),
    technological: blankTheme("technological"),
  };

  let applicable = 0;
  let excluded = 0;
  let justified = 0;
  let implemented = 0;
  let unjustifiedExclusions = 0;

  for (const c of ISO_27001_ANNEX_A) {
    const e = byCode.get(c.code);
    // Default for a control with no SoA row yet: applicable, unjustified, planned.
    const isApplicable = e ? e.applicable : true;
    const hasJustification = !!e && e.justification.trim().length > 0;
    const isImplemented = !!e && e.status === "implemented";

    const t = themeAgg[c.theme];
    t.total++;
    if (isApplicable) {
      applicable++;
      t.applicable++;
      if (hasJustification) {
        justified++;
        t.justified++;
      }
      if (isImplemented) {
        implemented++;
        t.implemented++;
      }
    } else {
      excluded++;
      if (!hasJustification) unjustifiedExclusions++;
    }
  }

  const completenessPct =
    applicable === 0 ? 0 : Math.round((justified / applicable) * 100);
  const implementedPct =
    applicable === 0 ? 0 : Math.round((implemented / applicable) * 100);

  return {
    total: ISO_27001_ANNEX_A.length,
    applicable,
    excluded,
    justified,
    implemented,
    completenessPct,
    implementedPct,
    unjustifiedExclusions,
    byTheme: themes.map((t) => themeAgg[t]),
  };
}

/**
 * Evidence coverage: of the applicable controls, how many carry at least one
 * evidence reference. Pure — caller supplies the applicable codes and the set of
 * codes that have evidence.
 */
export function evidenceCoverage(
  applicableCodes: string[],
  codesWithEvidence: Set<string>,
): { applicable: number; withEvidence: number; pct: number } {
  const applicable = applicableCodes.length;
  const withEvidence = applicableCodes.filter((c) =>
    codesWithEvidence.has(c),
  ).length;
  return {
    applicable,
    withEvidence,
    pct: applicable === 0 ? 0 : Math.round((withEvidence / applicable) * 100),
  };
}

function blankTheme(theme: IsoTheme): SoaThemeRollup {
  return {
    theme,
    label: ISO_THEME[theme].label,
    total: 0,
    applicable: 0,
    justified: 0,
    implemented: 0,
  };
}
