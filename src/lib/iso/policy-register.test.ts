import { describe, it, expect } from "vitest";
import {
  isoPolicyRuleDraft,
  policyRegisterSummary,
  ensureDisclaimer,
} from "./policy-register";
import {
  ISO_POLICY_CATALOG,
  isoPolicyByKey,
} from "@/content/iso-policy-catalog";
import { ISO_27001_ANNEX_A } from "./catalog";

const VALID = new Set(ISO_27001_ANNEX_A.map((c) => c.code));

describe("ISO policy catalog", () => {
  it("has unique keys and an apex ISMS policy", () => {
    const keys = ISO_POLICY_CATALOG.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(isoPolicyByKey.get("isms_policy")?.group).toBe("Management system");
  });

  it("only cites Annex A codes that exist (clause refs allowed)", () => {
    for (const e of ISO_POLICY_CATALOG) {
      for (const ref of e.annexRefs) {
        if (ref.startsWith("A.")) expect(VALID.has(ref)).toBe(true);
      }
    }
  });
});

describe("isoPolicyRuleDraft", () => {
  it("names the company, cites the refs and carries the disclaimer", () => {
    const entry = isoPolicyByKey.get("access_control")!;
    const md = isoPolicyRuleDraft(entry, "Acme Ltd");
    expect(md).toContain("Acme Ltd");
    expect(md).toContain("A.8.2");
    expect(md.toLowerCase()).toContain("not legal advice");
    expect(md).toContain("# Access Control Policy — Acme Ltd");
  });
});

describe("ensureDisclaimer", () => {
  it("appends the disclaimer only when missing", () => {
    expect(ensureDisclaimer("Body").toLowerCase()).toContain(
      "not legal advice",
    );
    const withIt =
      "Body\n\nDisclaimer: This is a generated draft, not legal advice.";
    expect(ensureDisclaimer(withIt)).toBe(withIt);
  });
});

describe("policyRegisterSummary", () => {
  it("computes coverage, approved and overdue counts", () => {
    const s = policyRegisterSummary([
      { doc: { status: "approved", overdue: false } },
      { doc: { status: "draft", overdue: true } },
      { doc: null },
      { doc: null },
    ]);
    expect(s.total).toBe(4);
    expect(s.inPlace).toBe(2);
    expect(s.approved).toBe(1);
    expect(s.coverage).toBe(50);
    expect(s.reviewOverdue).toBe(1);
  });

  it("reports 0% coverage for an empty register", () => {
    const s = policyRegisterSummary([{ doc: null }, { doc: null }]);
    expect(s.coverage).toBe(0);
    expect(s.inPlace).toBe(0);
  });
});
