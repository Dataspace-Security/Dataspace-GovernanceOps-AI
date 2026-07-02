import { describe, it, expect } from "vitest";
import { ismsManualFallback, type IsmsManualInput } from "./manual";

const base: IsmsManualInput = {
  orgName: "Acme Corp",
  scopeStatement: "Provide cyber security services from the Kolkata office.",
  scopeApproved: true,
  riskMethod: "ISO 27005 likelihood × impact (1–5)",
  policyApproved: 12,
  policyTotal: 17,
  soaApplicable: 90,
  soaImplemented: 40,
  soaJustified: 70,
  clausePct: 65,
  objectivesActive: 3,
  legalCount: 2,
  partiesActive: 4,
  assetsActive: 25,
  ownerRoles: ["CISO", "IT Manager", "DPO"],
  documentedInfo: [
    { label: "Scope", present: true },
    { label: "SoA", present: true },
    { label: "Risk method", present: false },
  ],
  readinessOverall: 58,
  readinessBand: "Developing",
  contextIssues: ["Cloud migration", "New DPDP Act"],
};

describe("ismsManualFallback", () => {
  it("builds a clause-ordered manual grounded in the inputs", () => {
    const m = ismsManualFallback(base);
    expect(m.title).toBe("ISMS Manual — Acme Corp");
    const keys = m.sections.map((s) => s.key);
    expect(keys).toEqual([
      "introduction",
      "scope",
      "context",
      "leadership",
      "roles",
      "risk",
      "objectives",
      "support",
      "operation",
      "evaluation",
      "improvement",
    ]);
    const byKey = Object.fromEntries(m.sections.map((s) => [s.key, s.body]));
    expect(byKey.scope).toContain("Kolkata");
    expect(byKey.leadership).toContain("12 of 17");
    expect(byKey.roles).toContain("CISO");
    expect(byKey.risk).toContain("90 applicable");
    expect(byKey.risk).toContain("ISO 27005");
    expect(byKey.objectives).toContain("3 measurable");
    expect(byKey.support).toContain("2/3"); // documented info count
    expect(byKey.evaluation).toContain("65%");
    expect(byKey.context).toContain("Cloud migration");
  });

  it("degrades gracefully when registers are empty", () => {
    const m = ismsManualFallback({
      ...base,
      orgName: "",
      scopeStatement: "",
      riskMethod: "",
      policyTotal: 0,
      policyApproved: 0,
      objectivesActive: 0,
      ownerRoles: [],
      contextIssues: [],
      partiesActive: 0,
    });
    const byKey = Object.fromEntries(m.sections.map((s) => [s.key, s.body]));
    expect(m.title).toBe("ISMS Manual — The organisation");
    expect(byKey.scope).toContain("not yet been documented");
    expect(byKey.objectives).toContain("to be set");
    expect(byKey.roles).toContain("roles register");
    // never throws, always 11 sections
    expect(m.sections).toHaveLength(11);
  });

  it("notes a draft (unapproved) scope statement", () => {
    const m = ismsManualFallback({ ...base, scopeApproved: false });
    expect(m.sections.find((s) => s.key === "scope")!.body).toContain(
      "pending approval",
    );
  });
});
