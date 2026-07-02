import { describe, it, expect } from "vitest";
import {
  cadenceDays,
  isScheduleDue,
  nextRunLabel,
} from "./audit-pack-schedule";

const now = new Date("2026-06-09T12:00:00.000Z");
const base = { enabled: true, cadence: "monthly", recipients: ["dpo@x.test"] };

describe("cadenceDays", () => {
  it("maps cadences to day thresholds", () => {
    expect(cadenceDays("weekly")).toBe(7);
    expect(cadenceDays("monthly")).toBe(30);
    expect(cadenceDays("unknown")).toBe(30);
  });
});

describe("isScheduleDue", () => {
  it("is false when disabled, empty, or no recipients", () => {
    expect(isScheduleDue(null, now)).toBe(false);
    expect(isScheduleDue({ ...base, enabled: false }, now)).toBe(false);
    expect(isScheduleDue({ ...base, recipients: [] }, now)).toBe(false);
  });
  it("is due when never run", () => {
    expect(isScheduleDue({ ...base, lastRunAt: null }, now)).toBe(true);
  });
  it("respects the cadence window", () => {
    const d = (days: number) => new Date(now.getTime() - days * 86_400_000);
    expect(isScheduleDue({ ...base, lastRunAt: d(10) }, now)).toBe(false); // monthly, 10d ago
    expect(isScheduleDue({ ...base, lastRunAt: d(31) }, now)).toBe(true);
    expect(
      isScheduleDue({ ...base, cadence: "weekly", lastRunAt: d(8) }, now),
    ).toBe(true);
    expect(
      isScheduleDue({ ...base, cadence: "weekly", lastRunAt: d(3) }, now),
    ).toBe(false);
  });
});

describe("nextRunLabel", () => {
  it("describes unscheduled / no-recipient / due / future states", () => {
    expect(nextRunLabel({ ...base, enabled: false }, now)).toBe(
      "Not scheduled",
    );
    expect(nextRunLabel({ ...base, recipients: [] }, now)).toMatch(
      /Add recipients/,
    );
    expect(nextRunLabel({ ...base, lastRunAt: null }, now)).toBe(
      "Due on next run",
    );
    expect(
      nextRunLabel(
        { ...base, lastRunAt: new Date("2026-06-01T00:00:00Z") },
        now,
      ),
    ).toBe("Next send 2026-07-01");
  });
});
