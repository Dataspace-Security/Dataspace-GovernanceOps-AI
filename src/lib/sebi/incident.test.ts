import { describe, it, expect } from "vitest";
import {
  CERTIN_REPORT_HOURS,
  certinDeadline,
  certinClockStatus,
  hoursToCertinDeadline,
  INCIDENT_TIMELINE_PHASES,
  CERTIN_EVIDENCE_TYPES,
} from "./incident";

const HOUR = 60 * 60 * 1000;
const detected = new Date("2026-06-10T09:00:00Z");

describe("SEBI / CERT-In incident timeline", () => {
  it("deadline is 6 hours from detection", () => {
    expect(CERTIN_REPORT_HOURS).toBe(6);
    expect(certinDeadline(detected).toISOString()).toBe(
      "2026-06-10T15:00:00.000Z",
    );
  });

  it("classifies the reporting clock", () => {
    const deadline = certinDeadline(detected);
    // 1h after detection → 5h remaining → on_track
    expect(
      certinClockStatus(deadline, new Date(detected.getTime() + 1 * HOUR)),
    ).toBe("on_track");
    // 5h after detection → 1h remaining → due_soon (≤2h window)
    expect(
      certinClockStatus(deadline, new Date(detected.getTime() + 5 * HOUR)),
    ).toBe("due_soon");
    // 7h after detection → overdue
    expect(
      certinClockStatus(deadline, new Date(detected.getTime() + 7 * HOUR)),
    ).toBe("overdue");
    // reported → done regardless of time
    expect(
      certinClockStatus(
        deadline,
        new Date(detected.getTime() + 7 * HOUR),
        new Date(detected.getTime() + 4 * HOUR),
      ),
    ).toBe("done");
  });

  it("computes hours remaining", () => {
    const deadline = certinDeadline(detected);
    expect(
      hoursToCertinDeadline(deadline, new Date(detected.getTime() + 2 * HOUR)),
    ).toBe(4);
    expect(
      hoursToCertinDeadline(deadline, new Date(detected.getTime() + 8 * HOUR)),
    ).toBe(-2);
  });

  it("timeline has the CERT-In reporting phase and recovery RTO/RPO", () => {
    const keys = INCIDENT_TIMELINE_PHASES.map((p) => p.key);
    expect(keys).toContain("report_certin");
    expect(keys).toContain("recover");
    const report = INCIDENT_TIMELINE_PHASES.find(
      (p) => p.key === "report_certin",
    );
    expect(report?.target).toMatch(/6 hours/);
    for (const p of INCIDENT_TIMELINE_PHASES) {
      expect(p.standardCodes.length).toBeGreaterThan(0);
    }
  });

  it("evidence types are well-formed with unique keys", () => {
    const keys = CERTIN_EVIDENCE_TYPES.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("forensic_images");
    expect(keys).toContain("certin_report");
  });
});
