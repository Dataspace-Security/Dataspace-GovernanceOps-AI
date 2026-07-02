import { describe, it, expect } from "vitest";
import {
  FRAMEWORK_PRODUCTS,
  getFrameworkProduct,
  purchasableProducts,
  formatPriceInr,
  frameworkWorkspacePath,
} from "./framework-catalog";
import { FRAMEWORK_OPTIONS } from "./frameworks";

describe("framework catalog", () => {
  it("every product key is a known framework option", () => {
    for (const p of FRAMEWORK_PRODUCTS) {
      expect(FRAMEWORK_OPTIONS).toContain(p.key);
    }
  });

  it("excludes plan-granted frameworks from purchasable", () => {
    const keys = purchasableProducts().map((p) => p.key);
    expect(keys).not.toContain("dpdp"); // base plan
    expect(keys).toContain("sebi_cscrf");
  });

  it("SEBI is a purchasable product with full metadata", () => {
    const sebi = getFrameworkProduct("sebi_cscrf")!;
    expect(sebi.planGranted).toBeUndefined();
    expect(sebi.priceInr).toBeGreaterThan(0);
    expect(sebi.trialDays).toBe(14);
    expect(sebi.whoMustComply.length).toBeGreaterThan(0);
    expect(sebi.controls).toBeGreaterThan(0);
  });

  it("formats INR price with Indian grouping, 'Included' when free", () => {
    expect(formatPriceInr(120000)).toBe("₹1,20,000/year");
    expect(formatPriceInr(0)).toBe("Included");
  });

  it("ISO/IEC 27001 is purchasable and routes to its own workspace", () => {
    const iso = getFrameworkProduct("iso_27001")!;
    expect(iso.planGranted).toBeUndefined();
    expect(iso.priceInr).toBeGreaterThan(0);
    expect(iso.controls).toBeGreaterThan(0);
    expect(purchasableProducts().map((p) => p.key)).toContain("iso_27001");
  });

  it("each standalone framework routes to its own workspace path", () => {
    expect(frameworkWorkspacePath("dpdp")).toBe("/dashboard");
    expect(frameworkWorkspacePath("sebi_cscrf")).toBe("/sebi");
    expect(frameworkWorkspacePath("iso_27001")).toBe("/iso");
    expect(frameworkWorkspacePath("unknown_x")).toContain("/controls");
  });
});
