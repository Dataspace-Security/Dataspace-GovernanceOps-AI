import { describe, it, expect } from "vitest";
import { slaDueFor, slaStatus, SLA_DAYS } from "./sla";

describe("slaDueFor", () => {
  const created = new Date("2026-06-01T00:00:00Z");

  it("uses 30 days for rights requests", () => {
    expect(slaDueFor("access", created).toISOString()).toBe(
      "2026-07-01T00:00:00.000Z",
    );
  });

  it("uses 7 days for grievances", () => {
    expect(slaDueFor("grievance", created).toISOString()).toBe(
      "2026-06-08T00:00:00.000Z",
    );
  });

  it("honours an override window", () => {
    expect(slaDueFor("access", created, 15).toISOString()).toBe(
      "2026-06-16T00:00:00.000Z",
    );
  });

  it("has a window for every request type", () => {
    for (const days of Object.values(SLA_DAYS)) {
      expect(days).toBeGreaterThan(0);
    }
  });
});

describe("slaStatus", () => {
  const due = new Date("2026-07-01T00:00:00Z");

  it("is closed when the request has a closedAt", () => {
    expect(slaStatus(due, new Date("2026-06-01"), new Date("2026-06-20"))).toBe(
      "closed",
    );
  });

  it("is on_track well before the due date", () => {
    expect(slaStatus(due, new Date("2026-06-01T00:00:00Z"))).toBe("on_track");
  });

  it("is due_soon within 3 days of the due date", () => {
    expect(slaStatus(due, new Date("2026-06-29T00:00:00Z"))).toBe("due_soon");
  });

  it("is overdue past the due date", () => {
    expect(slaStatus(due, new Date("2026-07-02T00:00:00Z"))).toBe("overdue");
  });
});
