import { describe, it, expect } from "vitest";
import {
  assetsRollup,
  classificationRank,
  isSensitive,
  assetTypeLabel,
  type AssetLite,
} from "./assets";

const a = (over: Partial<AssetLite> = {}): AssetLite => ({
  assetType: "information",
  classification: "internal",
  ownerRole: "CISO",
  status: "active",
  ...over,
});

describe("assetsRollup", () => {
  it("counts active/retired, ownership, sensitivity and inventory gate", () => {
    const r = assetsRollup([
      a({ classification: "restricted" }), // active, owned, sensitive
      a({ classification: "confidential", ownerRole: null }), // active, unowned, sensitive
      a({ assetType: "hardware", classification: "public" }), // active, owned
      a({ status: "retired", classification: "restricted" }), // retired → ignored
    ]);
    expect(r.total).toBe(4);
    expect(r.active).toBe(3);
    expect(r.retired).toBe(1);
    expect(r.owned).toBe(2);
    expect(r.unowned).toBe(1);
    expect(r.ownedPct).toBe(67);
    expect(r.sensitive).toBe(2); // only active confidential/restricted
    expect(r.hasInventory).toBe(true);
  });

  it("treats blank/whitespace owner as unowned", () => {
    const r = assetsRollup([a({ ownerRole: "   " }), a({ ownerRole: "" })]);
    expect(r.owned).toBe(0);
    expect(r.unowned).toBe(2);
  });

  it("empty register → ownedPct 100, no inventory", () => {
    const r = assetsRollup([]);
    expect(r.active).toBe(0);
    expect(r.ownedPct).toBe(100);
    expect(r.hasInventory).toBe(false);
    expect(r.byType).toEqual([]);
    expect(r.byClassification).toEqual([]);
  });

  it("groups by type and classification, present buckets only, catalog order", () => {
    const r = assetsRollup([
      a({ assetType: "service", classification: "confidential" }),
      a({ assetType: "information", classification: "public" }),
      a({ assetType: "information", classification: "confidential" }),
    ]);
    expect(r.byType).toEqual([
      { type: "information", count: 2 },
      { type: "service", count: 1 },
    ]);
    expect(r.byClassification).toEqual([
      { classification: "public", count: 1 },
      { classification: "confidential", count: 2 },
    ]);
  });
});

describe("helpers", () => {
  it("ranks classification sensitivity", () => {
    expect(classificationRank.restricted).toBeGreaterThan(
      classificationRank.confidential,
    );
    expect(classificationRank.confidential).toBeGreaterThan(
      classificationRank.internal,
    );
    expect(classificationRank.internal).toBeGreaterThan(
      classificationRank.public,
    );
  });

  it("flags sensitive classifications", () => {
    expect(isSensitive("restricted")).toBe(true);
    expect(isSensitive("confidential")).toBe(true);
    expect(isSensitive("internal")).toBe(false);
    expect(isSensitive("public")).toBe(false);
  });

  it("labels asset types", () => {
    expect(assetTypeLabel("information")).toBe("Information");
    expect(assetTypeLabel("hardware")).toBe("Hardware");
  });
});
