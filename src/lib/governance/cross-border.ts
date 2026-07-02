/**
 * Cross-border transfers (DPDP §16; XBT). Pure + testable: country matching
 * against the org's notified-restricted list, the transfer-register rollup, and
 * the §16 readiness verdict. No DB here.
 */

export type CrossBorderStatus = "active" | "ceased";
export type CrossBorderApproval = "draft" | "pending" | "approved" | "rejected";

/** Canonical form for case-/whitespace-insensitive country matching. */
export function normalizeCountry(s: string): string {
  return s.trim().toLowerCase();
}

/** Is `country` on the (normalized) restricted set? */
export function isRestricted(
  country: string,
  restricted: Set<string> | string[],
): boolean {
  const set =
    restricted instanceof Set
      ? restricted
      : new Set(restricted.map(normalizeCountry));
  return set.has(normalizeCountry(country));
}

export type TransferLike = {
  destination: string;
  basis: string | null;
  status: CrossBorderStatus;
  /** S47-3 approval gate. Omit for legacy/ungated callers (not counted). */
  approval?: CrossBorderApproval;
};

export type CrossBorderRollup = {
  /** Active transfers (ceased ones don't count toward obligations). */
  active: number;
  total: number;
  /** Active transfers to a restricted destination — a §16 breach to fix. */
  restricted: number;
  /** Active transfers with no recorded legal basis. */
  missingBasis: number;
  /** S47-3: active transfers not yet approved through the §16 gate. */
  unapproved: number;
};

/** Roll a transfer register up, flagging restricted destinations + missing basis. */
export function crossBorderRollup(
  transfers: TransferLike[],
  restricted: Set<string> | string[],
): CrossBorderRollup {
  const set =
    restricted instanceof Set
      ? restricted
      : new Set(restricted.map(normalizeCountry));
  const active = transfers.filter((t) => t.status === "active");
  return {
    active: active.length,
    total: transfers.length,
    restricted: active.filter((t) => isRestricted(t.destination, set)).length,
    missingBasis: active.filter((t) => !t.basis || !t.basis.trim()).length,
    unapproved: active.filter(
      (t) => t.approval != null && t.approval !== "approved",
    ).length,
  };
}

export type CrossBorderReadiness = CrossBorderRollup & {
  configured: boolean;
  missing: string[];
};

/**
 * §16 readiness: at least one transfer recorded, every active transfer carries a
 * legal basis, and no active transfer goes to a restricted destination.
 */
export function crossBorderReadiness(
  transfers: TransferLike[],
  restricted: Set<string> | string[],
): CrossBorderReadiness {
  const r = crossBorderRollup(transfers, restricted);
  const missing: string[] = [];
  if (r.active === 0) missing.push("Record your cross-border transfers (§16)");
  if (r.missingBasis > 0)
    missing.push(`Add a legal basis to ${r.missingBasis} transfer(s)`);
  if (r.restricted > 0)
    missing.push(
      `${r.restricted} transfer(s) go to a restricted destination (§16(1))`,
    );
  if (r.unapproved > 0)
    missing.push(`${r.unapproved} transfer(s) awaiting §16 approval`);
  return { ...r, configured: missing.length === 0, missing };
}
