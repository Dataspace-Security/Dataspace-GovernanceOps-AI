import { describe, it, expect } from "vitest";
import {
  soaJustificationFallback,
  riskTreatmentFallback,
  normalizeControlCode,
} from "./ai";
import { ISO_27001_ANNEX_A } from "./catalog";

const VALID = new Set(ISO_27001_ANNEX_A.map((c) => c.code));

describe("iso/ai normalizeControlCode", () => {
  it("extracts the canonical code from verbose / partial forms", () => {
    expect(normalizeControlCode("A.8.8")).toBe("A.8.8");
    expect(normalizeControlCode("A.8.8 — Management of vulnerabilities")).toBe(
      "A.8.8",
    );
    expect(normalizeControlCode("Annex A.5.1")).toBe("A.5.1");
    expect(normalizeControlCode("8.8")).toBe("A.8.8");
    expect(normalizeControlCode("A.99.99")).toBeNull(); // not in catalog
    expect(normalizeControlCode("not a code")).toBeNull();
  });
});

describe("iso/ai soaJustificationFallback", () => {
  const base = {
    code: "A.8.8",
    title: "Management of technical vulnerabilities",
    intent: "Identify and remediate vulnerabilities in a timely way.",
    evidence: "patch records, scan reports",
    scope: "SaaS platform and supporting cloud infrastructure",
  };

  it("writes an applicability justification grounded in scope + intent", () => {
    const t = soaJustificationFallback({ ...base, applicable: true });
    expect(t).toContain("A.8.8");
    expect(t).toContain("applicable");
    expect(t).toContain("SaaS platform"); // scope echoed
    expect(t).toContain("patch records"); // evidence echoed
  });

  it("writes a defensible exclusion basis when not applicable", () => {
    const t = soaJustificationFallback({ ...base, applicable: false });
    expect(t.toLowerCase()).toContain("excluded");
    expect(t.toLowerCase()).toContain("management review");
  });

  it("degrades gracefully with an empty scope", () => {
    const t = soaJustificationFallback({
      ...base,
      scope: "",
      applicable: true,
    });
    expect(t).toContain("the defined ISMS scope");
  });
});

describe("iso/ai riskTreatmentFallback", () => {
  it("maps keyworded risks to real Annex A controls", () => {
    const r = riskTreatmentFallback({
      title: "Unpatched servers exploited by ransomware",
      asset: "Production VMs",
      likelihood: 4,
      impact: 5,
    });
    expect(r.controlCodes).toContain("A.8.8"); // patch/vuln
    expect(r.controlCodes).toContain("A.8.7"); // malware
    expect(r.controlCodes.every((c) => VALID.has(c))).toBe(true);
    expect(r.rationale).toContain("L4×I5"); // likelihood × impact echoed
  });

  it("anchors on baseline controls when nothing matches", () => {
    const r = riskTreatmentFallback({
      title: "Some generic uncategorised concern",
      asset: null,
      likelihood: 2,
      impact: 2,
    });
    expect(r.controlCodes).toEqual(["A.5.1", "A.5.15", "A.8.8"]);
    expect(r.controlCodes.every((c) => VALID.has(c))).toBe(true);
  });

  it("dedupes, caps at 8, and only emits catalog codes", () => {
    const r = riskTreatmentFallback({
      title:
        "access password vendor cloud network encryption logging backup physical incident",
      asset: "everything",
      likelihood: 5,
      impact: 5,
    });
    expect(r.controlCodes.length).toBeLessThanOrEqual(8);
    expect(new Set(r.controlCodes).size).toBe(r.controlCodes.length);
    expect(r.controlCodes.every((c) => VALID.has(c))).toBe(true);
  });
});
