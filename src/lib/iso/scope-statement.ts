/**
 * Pure ISO/IEC 27001 clause 4.3 ISMS scope-statement logic. The deterministic
 * builder assembles a grounded scope statement from the org's ISMS profile
 * (scope/boundaries/exclusions), interested parties (4.2), legal & regulatory
 * requirements (5.31), the asset inventory and the risk method — the exact
 * inputs an auditor expects clause 4.3 to consider. The LLM wrapper (in ai.ts)
 * only rewrites this into polished prose. No prisma/next imports → unit-testable.
 */

export type ScopeStatementInput = {
  orgName: string;
  /** Free-text scope from the ISMS profile. */
  scope: string;
  /** Boundaries (physical/logical/organisational) from the profile context. */
  boundaries: string;
  /** Documented exclusions from the profile context. */
  exclusions: string;
  /** Active interested-party names (clause 4.2). */
  interestedParties: string[];
  /** Legal/regulatory/contractual requirement titles (Annex A 5.31). */
  legalTitles: string[];
  /** Distinct in-scope asset types from the inventory. */
  assetTypes: string[];
  /** Distinct asset locations, if recorded. */
  locations: string[];
  /** The information-security risk assessment method. */
  riskMethod: string;
};

/** Join a list into readable prose ("a, b and c"), capped to avoid sprawl. */
function humanList(items: string[], max = 8): string {
  const seen = Array.from(new Set(items.map((s) => s.trim()).filter(Boolean)));
  if (seen.length === 0) return "";
  const shown = seen.slice(0, max);
  const more = seen.length - shown.length;
  const base =
    shown.length === 1
      ? shown[0]
      : `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}`;
  return more > 0 ? `${base} (and ${more} more)` : base;
}

/**
 * Deterministic scope statement, always available with no API key. Grounded
 * strictly in the supplied inputs — empty inputs are simply omitted rather than
 * invented. The structure follows clause 4.3: purpose, boundaries, locations &
 * assets, interested parties, legal context, exclusions and risk method.
 */
export function scopeStatementFallback(i: ScopeStatementInput): string {
  const org = i.orgName.trim() || "The organisation";
  const paras: string[] = [];

  const scope = i.scope.trim();
  paras.push(
    scope
      ? `${org} has established an Information Security Management System (ISMS) in accordance with ISO/IEC 27001:2022. The scope of the ISMS is: ${scope}`
      : `${org} has established an Information Security Management System (ISMS) in accordance with ISO/IEC 27001:2022. This statement defines the boundaries and applicability of the ISMS (clause 4.3).`,
  );

  if (i.boundaries.trim()) {
    paras.push(`Boundaries of the ISMS: ${i.boundaries.trim()}`);
  }

  const locs = humanList(i.locations);
  const assets = humanList(i.assetTypes);
  if (locs || assets) {
    const bits: string[] = [];
    if (locs) bits.push(`the following locations/sites: ${locs}`);
    if (assets) bits.push(`information assets of these types: ${assets}`);
    paras.push(
      `In determining the scope, ${org} considered ${bits.join(", and ")}.`,
    );
  }

  const parties = humanList(i.interestedParties);
  if (parties) {
    paras.push(
      `The requirements of interested parties relevant to information security were considered (clause 4.2), including ${parties}.`,
    );
  }

  const legal = humanList(i.legalTitles);
  if (legal) {
    paras.push(
      `Applicable legal, statutory, regulatory and contractual requirements were taken into account (Annex A 5.31), including ${legal}.`,
    );
  }

  if (i.exclusions.trim()) {
    paras.push(
      `The following are explicitly excluded from the scope, with justification recorded in the Statement of Applicability: ${i.exclusions.trim()}`,
    );
  }

  if (i.riskMethod.trim()) {
    paras.push(
      `Information security risks within this scope are assessed and treated using ${i.riskMethod.trim()}.`,
    );
  }

  paras.push(
    "This scope statement is maintained as documented information, reviewed at management review and whenever significant change occurs.",
  );

  return paras.join("\n\n");
}

/** Which clause-4.3 inputs are present — surfaced to flag a thin scope. */
export function scopeStatementInputs(i: ScopeStatementInput): {
  hasScope: boolean;
  hasParties: boolean;
  hasLegal: boolean;
  hasAssets: boolean;
  grounded: number;
} {
  const hasScope = !!i.scope.trim();
  const hasParties = i.interestedParties.some((s) => s.trim());
  const hasLegal = i.legalTitles.some((s) => s.trim());
  const hasAssets = i.assetTypes.some((s) => s.trim());
  return {
    hasScope,
    hasParties,
    hasLegal,
    hasAssets,
    grounded: [hasScope, hasParties, hasLegal, hasAssets].filter(Boolean)
      .length,
  };
}
