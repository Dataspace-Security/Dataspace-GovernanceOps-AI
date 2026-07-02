import { describe, it, expect } from "vitest";
import {
  breachNoticeFallback,
  dsrResponseFallback,
  severityFallback,
  draftBreachNotice,
  draftDsrResponse,
  suggestIncidentSeverity,
  dpiaRisksFallback,
  suggestDpiaRisks,
  type IncidentInput,
} from "./operational";

const incident: IncidentInput = {
  title: "Laptop loss",
  type: "personal_data_breach",
  severity: "high",
  dataCategories: ["contact", "financial"],
  affectedCount: 1200,
  description: "An employee laptop with exposed customer records was stolen.",
};

describe("breachNoticeFallback", () => {
  it("addresses the Board with the incident facts", () => {
    const t = breachNoticeFallback(incident, "board");
    expect(t).toContain("Data Protection Board of India");
    expect(t).toContain("Laptop loss");
    expect(t).toContain("1200");
    expect(t).toContain("contact, financial");
  });

  it("addresses data principals for the principal notice", () => {
    const t = breachNoticeFallback(incident, "principals");
    expect(t).toContain("Dear Data Principal");
  });
});

describe("dsrResponseFallback", () => {
  it("has a tailored response per request type", () => {
    expect(dsrResponseFallback("erasure")).toMatch(/erased/i);
    expect(dsrResponseFallback("consent_withdrawal")).toMatch(/withdrawal/i);
  });
  it("falls back to a generic response for unknown types", () => {
    expect(dsrResponseFallback("nonexistent")).toMatch(/actioned/i);
  });
});

describe("severityFallback", () => {
  it("flags critical keywords", () => {
    expect(severityFallback("ransomware on the file server").severity).toBe(
      "critical",
    );
  });
  it("flags unauthorised access as high", () => {
    expect(severityFallback("unauthorized export of records").severity).toBe(
      "high",
    );
  });
  it("defaults to medium", () => {
    expect(severityFallback("misc note").severity).toBe("medium");
  });
});

// Without OPENAI_API_KEY (CI), the AI wrappers must return the fallback (ai:false).
describe("AI wrappers are null-safe (no key)", () => {
  it("draftBreachNotice falls back", async () => {
    const r = await draftBreachNotice(incident, "board");
    expect(r.ai).toBe(false);
    expect(r.text).toContain("Data Protection Board of India");
  });
  it("draftDsrResponse falls back", async () => {
    const r = await draftDsrResponse("access", null);
    expect(r.ai).toBe(false);
    expect(r.text.length).toBeGreaterThan(0);
  });
  it("suggestIncidentSeverity falls back", async () => {
    const r = await suggestIncidentSeverity("ransomware incident");
    expect(r.ai).toBe(false);
    expect(r.severity).toBe("critical");
  });
  it("suggestDpiaRisks falls back to deterministic starters", async () => {
    const r = await suggestDpiaRisks("Share customer data with a vendor.");
    expect(r.ai).toBe(false);
    expect(r.risks.length).toBeGreaterThanOrEqual(3);
    // vendor keyword adds the processor-risk row
    expect(r.risks.some((x) => /processor/i.test(x.description))).toBe(true);
  });
});

describe("dpiaRisksFallback", () => {
  it("adds a cross-border row when the description mentions transfers", () => {
    const risks = dpiaRisksFallback("Cross-border transfer of data abroad.");
    expect(risks.some((r) => /cross-border/i.test(r.description))).toBe(true);
    risks.forEach((r) => {
      expect(r.likelihood).toBeGreaterThanOrEqual(1);
      expect(r.severity).toBeLessThanOrEqual(5);
    });
  });
});
