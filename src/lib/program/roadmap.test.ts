import { describe, it, expect } from "vitest";
import { assignControlTiers } from "./roadmap";

describe("assignControlTiers", () => {
  it("puts controls with no prerequisites at tier 0", () => {
    expect(assignControlTiers({ A: [], B: [] })).toEqual({ A: 0, B: 0 });
  });

  it("increments tier along a prerequisite chain", () => {
    // C depends on B depends on A
    const t = assignControlTiers({ A: [], B: ["A"], C: ["B"] });
    expect(t).toEqual({ A: 0, B: 1, C: 2 });
  });

  it("uses the longest chain when a control has multiple prerequisites", () => {
    // D depends on A (tier 0) and C (tier 2) → tier 3
    const t = assignControlTiers({ A: [], B: ["A"], C: ["B"], D: ["A", "C"] });
    expect(t.D).toBe(3);
  });

  it("ignores prerequisites that are out of scope", () => {
    const t = assignControlTiers({ B: ["A"] }); // A not in the map
    expect(t).toEqual({ B: 0 });
  });

  it("resolves controls on a cycle to tier 0 (deterministic, order-independent)", () => {
    expect(assignControlTiers({ X: ["Y"], Y: ["X"] })).toEqual({ X: 0, Y: 0 });
    // Same graph, reversed key order → same result.
    expect(assignControlTiers({ Y: ["X"], X: ["Y"] })).toEqual({ X: 0, Y: 0 });
    // Self-loop.
    expect(assignControlTiers({ A: ["A"] })).toEqual({ A: 0 });
  });

  it("places a control that depends on a cycle one tier above it", () => {
    // B<->C cycle (tier 0); A depends on B.
    const t = assignControlTiers({ A: ["B"], B: ["C"], C: ["B"] });
    expect(t).toEqual({ A: 1, B: 0, C: 0 });
  });
});
