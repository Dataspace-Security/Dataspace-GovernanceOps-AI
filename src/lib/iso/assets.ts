/**
 * Pure ISO/IEC 27001 Annex A 5.9 (inventory of information & associated assets)
 * + 5.12 (classification of information) logic. An asset register underpins the
 * risk assessment: each asset has a type, an owner (5.9) and a classification
 * (5.12). The rollup feeds the asset page, the dashboard and the audit pack.
 * No prisma/next imports → unit-testable.
 */

export const ISO_ASSET_TYPES = [
  "information",
  "software",
  "hardware",
  "service",
  "people",
  "facility",
] as const;
export type IsoAssetType = (typeof ISO_ASSET_TYPES)[number];

export const ISO_ASSET_CLASSIFICATIONS = [
  "public",
  "internal",
  "confidential",
  "restricted",
] as const;
export type IsoAssetClassification = (typeof ISO_ASSET_CLASSIFICATIONS)[number];

/** Sensitivity ordering (5.12) — higher = more sensitive. */
export const classificationRank: Record<IsoAssetClassification, number> = {
  public: 0,
  internal: 1,
  confidential: 2,
  restricted: 3,
};

export const isActiveAsset = (status: string) => status === "active";

/** An asset is "sensitive" when classified confidential or restricted. */
export const isSensitive = (classification: string) =>
  classification === "confidential" || classification === "restricted";

export const assetTypeLabel = (t: string) =>
  t.charAt(0).toUpperCase() + t.slice(1);

export type AssetLite = {
  assetType: string;
  classification: string;
  ownerRole: string | null;
  status: string;
};

export type AssetsRollup = {
  total: number;
  active: number;
  retired: number;
  /** Active assets that have an owner assigned (Annex A 5.9 ownership). */
  owned: number;
  /** % of active assets with an owner (100 when there are no active assets). */
  ownedPct: number;
  /** Active assets classified confidential or restricted. */
  sensitive: number;
  /** Active assets with no owner — the 5.9 ownership gap. */
  unowned: number;
  byType: { type: IsoAssetType; count: number }[];
  byClassification: {
    classification: IsoAssetClassification;
    count: number;
  }[];
  /** At least one active asset recorded — the Annex A 5.9 inventory gate. */
  hasInventory: boolean;
};

export function assetsRollup(assets: AssetLite[]): AssetsRollup {
  let active = 0;
  let retired = 0;
  let owned = 0;
  let sensitive = 0;
  const typeCount = new Map<string, number>();
  const classCount = new Map<string, number>();
  for (const a of assets) {
    if (a.status === "retired") {
      retired++;
      continue;
    }
    active++;
    if ((a.ownerRole ?? "").trim()) owned++;
    if (isSensitive(a.classification)) sensitive++;
    typeCount.set(a.assetType, (typeCount.get(a.assetType) ?? 0) + 1);
    classCount.set(
      a.classification,
      (classCount.get(a.classification) ?? 0) + 1,
    );
  }
  return {
    total: assets.length,
    active,
    retired,
    owned,
    ownedPct: active === 0 ? 100 : Math.round((owned / active) * 100),
    sensitive,
    unowned: active - owned,
    byType: ISO_ASSET_TYPES.map((t) => ({
      type: t,
      count: typeCount.get(t) ?? 0,
    })).filter((x) => x.count > 0),
    byClassification: ISO_ASSET_CLASSIFICATIONS.map((c) => ({
      classification: c,
      count: classCount.get(c) ?? 0,
    })).filter((x) => x.count > 0),
    hasInventory: active > 0,
  };
}
