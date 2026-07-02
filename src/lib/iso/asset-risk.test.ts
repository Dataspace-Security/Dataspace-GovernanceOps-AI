import { describe, it, expect } from "vitest";
import { assetRiskCandidates, type AssetForRisk } from "./asset-risk";
import { ISO_27001_ANNEX_A } from "./catalog";

const VALID = new Set(ISO_27001_ANNEX_A.map((c) => c.code));

const asset = (over: Partial<AssetForRisk> = {}): AssetForRisk => ({
  name: "Customer database",
  assetType: "information",
  classification: "restricted",
  ...over,
});

describe("assetRiskCandidates", () => {
  it("generates candidates naming the asset and tagging treatment mitigate", () => {
    const out = assetRiskCandidates([asset()]);
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((c) => c.title.includes("Customer database"))).toBe(true);
    expect(out.every((c) => c.treatment === "mitigate")).toBe(true);
    expect(out.every((c) => c.assetName === "Customer database")).toBe(true);
  });

  it("scores confidentiality impact from the classification (restricted = 5)", () => {
    const restricted = assetRiskCandidates([
      asset({ classification: "restricted" }),
    ]).find((c) => /disclosure/i.test(c.title))!;
    const publicAsset = assetRiskCandidates([
      asset({ classification: "public" }),
    ]).find((c) => /disclosure/i.test(c.title))!;
    expect(restricted.impact).toBe(5);
    expect(publicAsset.impact).toBe(2);
  });

  it("only emits Annex A control codes that exist in the catalog", () => {
    const all = assetRiskCandidates([
      asset(),
      asset({ assetType: "software" }),
      asset({ assetType: "hardware" }),
      asset({ assetType: "service" }),
      asset({ assetType: "people" }),
      asset({ assetType: "facility" }),
    ]);
    for (const c of all) {
      for (const code of c.controlCodes) {
        expect(VALID.has(code)).toBe(true);
      }
    }
  });

  it("maps each asset type to its threat catalog", () => {
    const svc = assetRiskCandidates([asset({ assetType: "service" })]);
    expect(svc.some((c) => /outage/i.test(c.title))).toBe(true);
    expect(svc.some((c) => /supplier/i.test(c.title))).toBe(true);
    const people = assetRiskCandidates([asset({ assetType: "people" })]);
    expect(people.some((c) => /social engineering/i.test(c.title))).toBe(true);
  });

  it("falls back to information threats for an unknown asset type", () => {
    const out = assetRiskCandidates([asset({ assetType: "mystery" })]);
    expect(out.some((c) => /disclosure/i.test(c.title))).toBe(true);
  });

  it("orders candidates highest-score first within an asset", () => {
    const out = assetRiskCandidates([asset({ assetType: "software" })]);
    for (let i = 1; i < out.length; i++) {
      expect(out[i - 1].score).toBeGreaterThanOrEqual(out[i].score);
    }
  });

  it("returns nothing for an empty inventory", () => {
    expect(assetRiskCandidates([])).toEqual([]);
  });
});
