import { describe, it, expect } from "vitest";
import { auditRollup } from "./audit";
import { reviewRollup, reviewInputCompleteness, MR_INPUTS } from "./review";
import { isCertified, isoCertRank } from "./certification";

describe("iso/audit rollup", () => {
  it("counts closed audits, open findings and open majors", () => {
    const r = auditRollup([
      {
        status: "closed",
        findings: [
          { type: "minor", status: "verified" },
          { type: "major", status: "open" },
        ],
      },
      {
        status: "fieldwork",
        findings: [{ type: "observation", status: "in_progress" }],
      },
    ]);
    expect(r.totalAudits).toBe(2);
    expect(r.closedAudits).toBe(1);
    expect(r.openAudits).toBe(1);
    expect(r.openFindings).toBe(2); // major open + observation in_progress
    expect(r.openMajor).toBe(1);
  });
});

describe("iso/management review", () => {
  it("scores 9.3 input completeness", () => {
    expect(reviewInputCompleteness({})).toBe(0);
    const all = Object.fromEntries(MR_INPUTS.map((i) => [i.key, true]));
    expect(reviewInputCompleteness(all)).toBe(100);
    const half = { [MR_INPUTS[0].key]: true };
    expect(reviewInputCompleteness(half)).toBe(
      Math.round((1 / MR_INPUTS.length) * 100),
    );
  });
  it("rolls up open actions vs decisions", () => {
    const r = reviewRollup([
      {
        items: [
          { kind: "decision", status: "open" },
          { kind: "action", status: "open" },
          { kind: "action", status: "done" },
        ],
      },
    ]);
    expect(r.total).toBe(1);
    expect(r.decisions).toBe(1);
    expect(r.openActions).toBe(1);
  });
});

describe("iso/certification", () => {
  it("recognises a held certificate across maintenance stages", () => {
    expect(isCertified("preparation")).toBe(false);
    expect(isCertified("stage2")).toBe(false);
    expect(isCertified("certified")).toBe(true);
    expect(isCertified("surveillance")).toBe(true);
    expect(isCertified("recertification")).toBe(true);
  });
  it("ranks stages in order", () => {
    expect(isoCertRank.preparation).toBeLessThan(isoCertRank.stage1);
    expect(isoCertRank.stage1).toBeLessThan(isoCertRank.stage2);
    expect(isoCertRank.stage2).toBeLessThan(isoCertRank.certified);
  });
});
