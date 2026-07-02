import { describe, it, expect } from "vitest";
import {
  soaSummaryDelta,
  diffSoaEntries,
  type SoaSnapshotEntry,
} from "@/lib/iso/soa-snapshot";

const entry = (over: Partial<SoaSnapshotEntry>): SoaSnapshotEntry => ({
  controlCode: "A.5.1",
  applicable: true,
  status: "planned",
  justification: "",
  owner: "",
  ...over,
});

describe("soaSummaryDelta", () => {
  it("computes current minus snapshot per metric", () => {
    const d = soaSummaryDelta(
      {
        applicable: 90,
        implemented: 40,
        justified: 70,
        completenessPct: 78,
        implementedPct: 44,
      },
      {
        applicable: 91,
        implemented: 55,
        justified: 88,
        completenessPct: 97,
        implementedPct: 60,
      },
    );
    expect(d).toEqual({
      applicable: 1,
      implemented: 15,
      justified: 18,
      completenessPct: 19,
      implementedPct: 16,
    });
  });
});

describe("diffSoaEntries", () => {
  it("reports identical when nothing changed", () => {
    const snap = [entry({ controlCode: "A.5.1", status: "implemented" })];
    const d = diffSoaEntries(snap, snap);
    expect(d.identical).toBe(true);
    expect(d.changes).toEqual([]);
  });

  it("detects status and justification changes", () => {
    const snap = [
      entry({ controlCode: "A.5.1", status: "planned", justification: "" }),
    ];
    const curr = [
      entry({
        controlCode: "A.5.1",
        status: "implemented",
        justification: "Access policy in force",
      }),
    ];
    const d = diffSoaEntries(snap, curr);
    expect(d.statusChanges).toBe(1);
    expect(d.justificationChanges).toBe(1);
    expect(d.identical).toBe(false);
    const status = d.changes.find((c) => c.kind === "status_changed")!;
    expect(status).toMatchObject({ from: "planned", to: "implemented" });
  });

  it("detects applicability flips and does not double-count fields", () => {
    const snap = [
      entry({
        controlCode: "A.5.7",
        applicable: false,
        status: "not_applicable",
      }),
    ];
    const curr = [
      entry({ controlCode: "A.5.7", applicable: true, status: "planned" }),
    ];
    const d = diffSoaEntries(snap, curr);
    expect(d.madeApplicable).toBe(1);
    expect(d.statusChanges).toBe(0); // applicability flip dominates
    expect(d.changes).toHaveLength(1);
    expect(d.changes[0].kind).toBe("made_applicable");
  });

  it("treats a control missing from the snapshot as default-excluded", () => {
    const curr = [entry({ controlCode: "A.8.9", applicable: true })];
    const d = diffSoaEntries([], curr);
    expect(d.madeApplicable).toBe(1);
  });
});
