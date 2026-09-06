import { describe, it, expect } from "vitest";
import {
  withinCadence,
  nextDue,
  cadenceState,
  sdfReadiness,
  dataAuditTally,
} from "./sdf";

const now = new Date("2026-06-23T00:00:00.000Z");

describe("cadenceState", () => {
  it("is 'never' when no record exists", () => {
    expect(cadenceState(null, 365, now).state).toBe("never");
  });
  it("is 'current' well inside the window", () => {
    const r = cadenceState(new Date("2026-06-01"), 365, now);
    expect(r.state).toBe("current");
    expect(r.dueInDays).toBeGreaterThan(30);
  });
  it("is 'due_soon' within the default 30-day window", () => {
    // last done ~350d ago on a 365d cadence → ~15 days left
    const r = cadenceState(new Date("2025-07-08"), 365, now);
    expect(r.state).toBe("due_soon");
    expect(r.dueInDays).toBeLessThanOrEqual(30);
  });
  it("is 'overdue' past the next-due date, with whole days overdue", () => {
    const r = cadenceState(new Date("2025-01-01"), 365, now);
    expect(r.state).toBe("overdue");
    expect(r.overdueByDays).toBeGreaterThan(0);
    expect(r.dueInDays).toBeNull();
  });
  it("is 'current' when the cadence is disabled (non-positive)", () => {
    expect(cadenceState(new Date("2020-01-01"), 0, now).state).toBe("current");
  });
});

describe("withinCadence", () => {
  it("is true when the last action is inside the window", () => {
    expect(withinCadence(new Date("2026-01-01"), 365, now)).toBe(true);
  });
  it("is false when the last action is older than the cadence", () => {
    expect(withinCadence(new Date("2025-01-01"), 365, now)).toBe(false);
  });
  it("is false for a never-done obligation or non-positive cadence", () => {
    expect(withinCadence(null, 365, now)).toBe(false);
    expect(withinCadence(new Date("2026-06-01"), 0, now)).toBe(false);
  });
});

describe("nextDue", () => {
  it("adds the cadence to the last action date", () => {
    expect(nextDue(new Date("2026-01-01T00:00:00Z"), 365)).toEqual(
      new Date("2027-01-01T00:00:00Z"),
    );
  });
  it("is null when never done", () => {
    expect(nextDue(null, 365)).toBeNull();
  });
});

describe("sdfReadiness", () => {
  const full = {
    dpoAppointed: true,
    independentAuditor: true,
    periodicDpiaCurrent: true,
    periodicAuditCurrent: true,
  };
  it("configured only when all four §10 duties are met", () => {
    const r = sdfReadiness(full);
    expect(r.configured).toBe(true);
    expect(r.missing).toEqual([]);
  });
  it("lists all four when nothing is in place", () => {
    const r = sdfReadiness({
      dpoAppointed: false,
      independentAuditor: false,
      periodicDpiaCurrent: false,
      periodicAuditCurrent: false,
    });
    expect(r.configured).toBe(false);
    expect(r.missing).toHaveLength(4);
  });
  it("flags only the unmet duty", () => {
    const r = sdfReadiness({ ...full, periodicAuditCurrent: false });
    expect(r.configured).toBe(false);
    expect(r.missing).toEqual([
      "Complete a periodic data audit (Sec.10(2)(c))",
    ]);
  });
});

describe("dataAuditTally", () => {
  it("tallies by status with a total", () => {
    expect(
      dataAuditTally([
        { status: "planned" },
        { status: "completed" },
        { status: "completed" },
        { status: "in_progress" },
      ]),
    ).toEqual({ planned: 1, in_progress: 1, completed: 2, total: 4 });
  });
});
