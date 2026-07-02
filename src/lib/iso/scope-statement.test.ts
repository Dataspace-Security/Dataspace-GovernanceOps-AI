import { describe, it, expect } from "vitest";
import {
  scopeStatementFallback,
  scopeStatementInputs,
  type ScopeStatementInput,
} from "@/lib/iso/scope-statement";

const base: ScopeStatementInput = {
  orgName: "Acme Corp",
  scope: "All cloud services delivering the Acme SaaS platform",
  boundaries: "AWS ap-south-1; the engineering and support teams",
  exclusions: "On-prem legacy payroll system",
  interestedParties: ["Customers", "SEBI", "Employees"],
  legalTitles: ["DPDP Act 2023", "SEBI CSCRF"],
  assetTypes: ["software", "service", "people"],
  locations: ["Mumbai HQ", "AWS ap-south-1"],
  riskMethod: "a documented ISO 27005 risk assessment",
};

describe("scopeStatementFallback", () => {
  it("grounds the statement in the supplied inputs", () => {
    const out = scopeStatementFallback(base);
    expect(out).toContain("Acme Corp");
    expect(out).toContain("Acme SaaS platform");
    expect(out).toContain("ISO/IEC 27001:2022");
    expect(out).toContain("Customers"); // interested parties
    expect(out).toContain("DPDP Act 2023"); // legal
    expect(out).toContain("On-prem legacy payroll system"); // exclusions
    expect(out).toContain("ISO 27005"); // risk method
    // Multi-paragraph controlled document.
    expect(out.split("\n\n").length).toBeGreaterThan(4);
    expect(out).toContain("documented information");
  });

  it("omits absent sections instead of inventing them", () => {
    const out = scopeStatementFallback({
      orgName: "",
      scope: "",
      boundaries: "",
      exclusions: "",
      interestedParties: [],
      legalTitles: [],
      assetTypes: [],
      locations: [],
      riskMethod: "",
    });
    expect(out).toContain("The organisation"); // org fallback
    expect(out).toContain("clause 4.3");
    expect(out).not.toContain("interested parties relevant");
    expect(out).not.toContain("excluded from the scope");
    expect(out).not.toMatch(/assessed and treated using/);
  });

  it("caps long lists and de-duplicates", () => {
    const many = Array.from({ length: 12 }, (_, n) => `Party ${n + 1}`);
    const out = scopeStatementFallback({
      ...base,
      interestedParties: [...many, "Party 1"], // duplicate ignored
    });
    expect(out).toContain("and 4 more"); // 12 distinct, 8 shown
  });
});

describe("scopeStatementInputs", () => {
  it("counts grounded inputs", () => {
    const g = scopeStatementInputs(base);
    expect(g).toMatchObject({
      hasScope: true,
      hasParties: true,
      hasLegal: true,
      hasAssets: true,
      grounded: 4,
    });
  });

  it("flags a thin scope", () => {
    const g = scopeStatementInputs({
      ...base,
      scope: "",
      interestedParties: [],
      legalTitles: [],
      assetTypes: [],
    });
    expect(g.grounded).toBe(0);
  });
});
