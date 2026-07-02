/**
 * Region Compliance Heat Map (EN-7). Aggregates the retail estate by region:
 * store + franchise counts, the average Franchise Trust Score (the per-region
 * posture signal), and open DSRs. Pure + deterministic for tests.
 */

export type RegionStore = {
  region: string | null;
  kind: string; // owned | franchise
  vendorId: string | null;
};

export type RegionRow = {
  region: string;
  stores: number;
  ownedStores: number;
  franchises: number;
  avgTrust: number | null; // null when the region has no scored franchises
  openDsrs: number;
};

const UNASSIGNED = "Unassigned";

export function regionRollup(
  stores: RegionStore[],
  trustByVendor: Map<string, number>,
  openDsrByRegion: Map<string, number>,
): RegionRow[] {
  const byRegion = new Map<string, RegionStore[]>();
  for (const s of stores) {
    const r = s.region?.trim() || UNASSIGNED;
    (byRegion.get(r) ?? byRegion.set(r, []).get(r)!).push(s);
  }

  const rows: RegionRow[] = [];
  for (const [region, list] of byRegion) {
    const franchiseScores = list
      .filter((s) => s.kind === "franchise" && s.vendorId)
      .map((s) => trustByVendor.get(s.vendorId!))
      .filter((n): n is number => typeof n === "number");
    const avgTrust =
      franchiseScores.length > 0
        ? Math.round(
            franchiseScores.reduce((a, b) => a + b, 0) / franchiseScores.length,
          )
        : null;
    rows.push({
      region,
      stores: list.length,
      ownedStores: list.filter((s) => s.kind === "owned").length,
      franchises: list.filter((s) => s.kind === "franchise").length,
      avgTrust,
      openDsrs: openDsrByRegion.get(region) ?? 0,
    });
  }
  return rows.sort((a, b) => a.region.localeCompare(b.region));
}
