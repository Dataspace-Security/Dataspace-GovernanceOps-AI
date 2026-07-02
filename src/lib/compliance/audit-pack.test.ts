import { describe, it, expect } from "vitest";
import { summarizeAuditPack, scopeByFramework, inRange } from "./audit-pack";
import { parsePackParams, parseDateParam } from "./audit-pack-params";

describe("summarizeAuditPack", () => {
  it("averages audit readiness and totals open items", () => {
    expect(
      summarizeAuditPack({
        trustScore: 72,
        auditReadiness: [{ auditReady: 80 }, { auditReady: 60 }],
        dsr: { open: 2, overdue: 1 },
        incident: { open: 1, overdue: 0 },
        consentRequiredGaps: 3,
        consentReconsentDue: 4,
        dpaGaps: 2,
      }),
    ).toEqual({ trustScore: 72, auditReadyAvg: 70, openItems: 12 });
  });

  it("handles an empty program (no frameworks, nothing open)", () => {
    expect(
      summarizeAuditPack({
        trustScore: 0,
        auditReadiness: [],
        dsr: { open: 0, overdue: 0 },
        incident: { open: 0, overdue: 0 },
        consentRequiredGaps: 0,
        consentReconsentDue: 0,
        dpaGaps: 0,
      }),
    ).toEqual({ trustScore: 0, auditReadyAvg: 0, openItems: 0 });
  });

  it("does not count overdue separately from open in the open-items total", () => {
    // open already includes overdue items, so only open is summed.
    const r = summarizeAuditPack({
      trustScore: 50,
      auditReadiness: [{ auditReady: 50 }],
      dsr: { open: 5, overdue: 5 },
      incident: { open: 0, overdue: 0 },
      consentRequiredGaps: 0,
      consentReconsentDue: 0,
      dpaGaps: 0,
    });
    expect(r.openItems).toBe(5);
  });
});

describe("scopeByFramework", () => {
  const rows = [
    { framework: "dpdp", n: 1 },
    { framework: "fw_b", n: 2 },
    { framework: "dpdp", n: 3 },
  ];
  it("returns all rows when no key is given", () => {
    expect(scopeByFramework(rows, null, (r) => r.framework)).toHaveLength(3);
    expect(scopeByFramework(rows, undefined, (r) => r.framework)).toHaveLength(
      3,
    );
  });
  it("keeps only the matching framework", () => {
    expect(scopeByFramework(rows, "dpdp", (r) => r.framework)).toEqual([
      { framework: "dpdp", n: 1 },
      { framework: "dpdp", n: 3 },
    ]);
  });
  it("returns nothing for an unmatched key", () => {
    expect(scopeByFramework(rows, "fw_c", (r) => r.framework)).toEqual([]);
  });
});

describe("inRange", () => {
  const d = new Date("2026-03-15T00:00:00.000Z");
  it("is open-ended when bounds are null", () => {
    expect(inRange(d, null, null)).toBe(true);
  });
  it("respects the lower bound", () => {
    expect(inRange(d, new Date("2026-03-16T00:00:00.000Z"), null)).toBe(false);
    expect(inRange(d, new Date("2026-03-14T00:00:00.000Z"), null)).toBe(true);
  });
  it("respects the upper bound", () => {
    expect(inRange(d, null, new Date("2026-03-14T00:00:00.000Z"))).toBe(false);
    expect(inRange(d, null, new Date("2026-03-16T00:00:00.000Z"))).toBe(true);
  });
});

describe("parsePackParams", () => {
  const parse = (q: string) => parsePackParams(new URLSearchParams(q));
  it("defaults to unscoped on empty params", () => {
    expect(parse("")).toEqual({ framework: null, from: null, to: null });
  });
  it("accepts a registered framework and ignores unknown ones", () => {
    expect(parse("framework=dpdp").framework).toBe("dpdp");
    expect(parse("framework=bogus").framework).toBeNull();
  });
  it("parses dates and pushes `to` to end-of-day (inclusive)", () => {
    const { from, to } = parse("from=2026-01-01&to=2026-06-09");
    expect(from?.toISOString()).toBe("2026-01-01T00:00:00.000Z");
    expect(to?.toISOString()).toBe("2026-06-09T23:59:59.999Z");
  });
  it("ignores malformed dates", () => {
    expect(parseDateParam("not-a-date")).toBeNull();
    expect(parseDateParam("2026-13-40")).toBeNull();
    expect(parse("from=garbage").from).toBeNull();
  });
});
