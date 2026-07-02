import { describe, it, expect } from "vitest";
import { policyRuleDraft, ensureDisclaimer } from "./policy-register";
import { companyProfileText, type SebiCompanyProfile } from "./company-profile";
import { getPolicyCatalogEntry } from "@/content/sebi-policy-catalog";

describe("policyRuleDraft", () => {
  it("uses the rich rule template for a templated policy", () => {
    const entry = getPolicyCatalogEntry("access_control")!;
    const md = policyRuleDraft(entry, "Acme Securities");
    expect(md).toContain("Access Control Policy");
    expect(md).toContain("Acme Securities");
    expect(md).toContain("Disclaimer:");
  });

  it("builds a grounded draft citing real CSCRF codes for a non-templated policy", () => {
    const entry = getPolicyCatalogEntry("cyber_risk_management_policy")!;
    const md = policyRuleDraft(entry, "Acme Securities");
    expect(md).toContain("# Cyber Risk Management Policy — Acme Securities");
    // Every mandate code is cited (no fabricated clause text, just the codes).
    for (const code of entry.mandatedBy) expect(md).toContain(code);
    expect(md).toContain("Disclaimer:");
  });
});

describe("ensureDisclaimer", () => {
  it("appends the disclaimer when an AI draft omits it", () => {
    const out = ensureDisclaimer("# Some Policy\n\nBody without a disclaimer.");
    expect(out).toMatch(/not legal advice\.$/);
  });
  it("leaves a draft that already has the disclaimer unchanged", () => {
    const md =
      "# Some Policy\n\nBody.\n\nDisclaimer: This is a generated draft, not legal advice.";
    expect(ensureDisclaimer(md)).toBe(md);
  });
});

describe("companyProfileText", () => {
  it("includes RE structure for prompt grounding", () => {
    const p: SebiCompanyProfile = {
      company: "Acme Securities",
      reTypeLabel: "Stock Broker",
      categoryLabel: "Mid-size",
      scopeSummary: "80 of 100 CSCRF standards in scope for this category",
      sizing: ["Clients: 50000"],
      systemsSummary: "12 systems catalogued, 3 critical/high; hosting: cloud",
      readiness: 64,
      topGaps: ["MFA for untrusted->trusted access"],
    };
    const txt = companyProfileText(p);
    expect(txt).toContain("RE type: Stock Broker");
    expect(txt).toContain("CSCRF category: Mid-size");
    expect(txt).toContain("Systems: 12 systems catalogued");
    expect(txt).toContain("CSCRF readiness: 64%");
  });
});
