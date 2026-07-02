import { describe, it, expect } from "vitest";
import {
  snapshotFromRisks,
  burndownSeries,
  type StoredSnapshot,
} from "./risk-burndown";

describe("snapshotFromRisks", () => {
  it("captures open/untreated/band/residual posture from active risks", () => {
    const m = snapshotFromRisks([
      // A: open critical (5x5), mitigate, no controls → open + untreated + critical
      {
        likelihood: 5,
        impact: 5,
        status: "open",
        treatment: "mitigate",
        controlCodes: [],
      },
      // B: treated medium (3x3) with a recorded + accepted residual → active,
      // residualRecorded + residualAccepted, not "open"
      {
        likelihood: 3,
        impact: 3,
        status: "treated",
        treatment: "mitigate",
        controlCodes: ["A.5.1"],
        residualLikelihood: 2,
        residualImpact: 2,
        acceptedBy: "CISO",
      },
      // C: open high (4x3=12), mitigate WITH a control, residual recorded but
      // not accepted → open (not untreated), residualRecorded only
      {
        likelihood: 4,
        impact: 3,
        status: "open",
        treatment: "mitigate",
        controlCodes: ["A.8.8"],
        residualLikelihood: 2,
        residualImpact: 2,
      },
      // D: closed → excluded from active band counts
      {
        likelihood: 5,
        impact: 4,
        status: "closed",
        treatment: "mitigate",
        controlCodes: [],
      },
    ]);
    expect(m.openTotal).toBe(3); // A(open) + B(treated) + C(open); D closed excluded
    expect(m.untreated).toBe(1); // A only (B,C have controls)
    expect(m.critical).toBe(1); // A (5x5); D closed excluded
    expect(m.high).toBe(1); // C (4x3=12)
    expect(m.medium).toBe(1); // B (3x3)
    expect(m.residualRecorded).toBe(2); // B (treated) + C (open)
    expect(m.residualAccepted).toBe(1); // B only
  });

  it("is all-zero for an empty register", () => {
    const m = snapshotFromRisks([]);
    expect(m).toMatchObject({ openTotal: 0, critical: 0, residualAccepted: 0 });
  });
});

const snap = (
  capturedAt: string,
  high: number,
  critical: number,
  openTotal = high + critical,
): StoredSnapshot => ({
  capturedAt,
  openTotal,
  untreated: 0,
  low: 0,
  medium: 0,
  high,
  critical,
  residualRecorded: 0,
  residualAccepted: 0,
});

describe("burndownSeries", () => {
  it("orders ascending and computes an improving (down) trend", () => {
    const s = burndownSeries([
      snap("2026-03-01", 2, 2), // elevated 4
      snap("2026-01-01", 4, 3), // elevated 7 (earliest)
      snap("2026-02-01", 3, 2), // elevated 5
    ]);
    expect(s.points.map((p) => p.date)).toEqual([
      "2026-01-01",
      "2026-02-01",
      "2026-03-01",
    ]);
    expect(s.first?.elevated).toBe(7);
    expect(s.latest?.elevated).toBe(4);
    expect(s.elevatedDelta).toBe(-3);
    expect(s.direction).toBe("down");
    expect(s.atTarget).toBe(false);
  });

  it("flags worsening and at-target", () => {
    expect(
      burndownSeries([snap("2026-01-01", 0, 0), snap("2026-02-01", 1, 2)]),
    ).toMatchObject({ direction: "up", elevatedDelta: 3, atTarget: false });
    expect(
      burndownSeries([snap("2026-01-01", 2, 1), snap("2026-02-01", 0, 0)]),
    ).toMatchObject({ direction: "down", atTarget: true });
  });

  it("handles one and zero snapshots", () => {
    expect(burndownSeries([]).direction).toBe("none");
    expect(burndownSeries([]).latest).toBeNull();
    const one = burndownSeries([snap("2026-01-01", 1, 1)]);
    expect(one.count).toBe(1);
    expect(one.direction).toBe("flat");
    expect(one.elevatedDelta).toBe(0);
  });
});
