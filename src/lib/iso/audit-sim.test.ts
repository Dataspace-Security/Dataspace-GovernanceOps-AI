import { describe, it, expect } from "vitest";
import { simulatorScore } from "@/lib/iso/audit-sim";
import type { IsoSimQuestion } from "@/content/iso-stage2-questions";

// A tiny fixed bank so the maths is easy to assert (areas reused from catalog).
const BANK: IsoSimQuestion[] = [
  { id: "a1", area: "leadership", clause: "5.2", question: "", lookFor: "" },
  { id: "a2", area: "leadership", clause: "5.3", question: "", lookFor: "" },
  { id: "b1", area: "improvement", clause: "10.1", question: "", lookFor: "" },
];

describe("simulatorScore", () => {
  it("returns a zeroed, not-started score with no responses", () => {
    const s = simulatorScore([], BANK);
    expect(s.started).toBe(false);
    expect(s.answered).toBe(0);
    expect(s.overall).toBe(0);
    expect(s.total).toBe(3);
    expect(s.weakest).toEqual([]);
  });

  it("weights evidenced=1, partial=0.5, gap=0 over answered questions", () => {
    const s = simulatorScore(
      [
        { questionId: "a1", status: "evidenced" },
        { questionId: "a2", status: "partial" },
        { questionId: "b1", status: "gap" },
      ],
      BANK,
    );
    expect(s.started).toBe(true);
    expect(s.answered).toBe(3);
    expect(s.gaps).toBe(1);
    // (1 + 0.5 + 0) / 3 = 50
    expect(s.overall).toBe(50);
    const lead = s.areas.find((a) => a.key === "leadership")!;
    expect(lead.pct).toBe(75); // (1 + 0.5)/2
    expect(lead.evidenced).toBe(1);
    expect(lead.partial).toBe(1);
  });

  it("excludes n/a and unanswered from the denominator", () => {
    const s = simulatorScore(
      [
        { questionId: "a1", status: "evidenced" },
        { questionId: "a2", status: "na" },
        // b1 unanswered
      ],
      BANK,
    );
    expect(s.answered).toBe(1);
    expect(s.overall).toBe(100); // only the evidenced one counts
    const lead = s.areas.find((a) => a.key === "leadership")!;
    expect(lead.answered).toBe(1);
    expect(lead.pct).toBe(100);
  });

  it("surfaces weakest answered areas worst-first", () => {
    const s = simulatorScore(
      [
        { questionId: "a1", status: "gap" }, // leadership 0%
        { questionId: "b1", status: "evidenced" }, // improvement 100% (excluded from weakest)
      ],
      BANK,
    );
    expect(s.weakest[0].key).toBe("leadership");
    expect(s.weakest.some((a) => a.key === "improvement")).toBe(false);
  });

  it("ignores unknown question ids", () => {
    const s = simulatorScore(
      [{ questionId: "ghost", status: "evidenced" }],
      BANK,
    );
    expect(s.answered).toBe(0);
    expect(s.started).toBe(false);
  });
});
