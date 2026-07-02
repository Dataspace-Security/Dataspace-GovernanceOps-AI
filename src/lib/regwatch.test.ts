import { describe, it, expect } from "vitest";
import {
  summarizeImpact,
  needsReassessment,
  isHidden,
  type RegUpdate,
} from "./regwatch";

const updates: RegUpdate[] = [
  {
    id: "u1",
    frameworkKey: "dpdp",
    publishedAt: new Date("2026-03-18"),
    impactedControlIds: ["c1", "c2", "c3"],
  },
  {
    id: "u2",
    frameworkKey: "dpdp",
    publishedAt: new Date("2026-01-15"),
    impactedControlIds: ["c3", "c4"], // c3 overlaps u1
  },
  {
    id: "u3",
    frameworkKey: "sebi_cscrf",
    publishedAt: new Date("2026-04-09"),
    impactedControlIds: ["c5"],
  },
  {
    id: "u4",
    frameworkKey: "accessibility", // not in scope
    publishedAt: new Date("2026-05-01"),
    impactedControlIds: ["c1"],
  },
];

describe("summarizeImpact", () => {
  it("counts only in-scope frameworks and org-owned controls, de-duped", () => {
    const r = summarizeImpact(
      updates,
      ["dpdp", "sebi_cscrf"],
      ["c1", "c2", "c3", "c4", "c5"],
    );
    expect(r.relevantUpdates).toBe(3); // u1,u2,u3 (u4 out of scope)
    // c1..c4 from dpdp + c5 from iso = 5 unique
    expect(r.impactedControlCount).toBe(5);
    expect(r.byFramework).toEqual({ dpdp: 4, sebi_cscrf: 1 });
  });

  it("ignores updates for frameworks not in scope", () => {
    const r = summarizeImpact(updates, ["dpdp"], ["c1", "c5"]);
    // only dpdp updates count; org owns c1 (impacted by u1) but not c5's iso
    expect(r.impactedControlCount).toBe(1);
    expect(r.byFramework).toEqual({ dpdp: 1 });
  });

  it("only tallies controls the org actually assessed", () => {
    const r = summarizeImpact(updates, ["dpdp"], ["c4"]); // org only has c4
    expect(r.impactedControlCount).toBe(1);
    expect(r.impactedControlIds).toEqual(["c4"]);
  });

  it("flags updates newer than the last assessment", () => {
    const r = summarizeImpact(
      updates,
      ["dpdp", "sebi_cscrf"],
      ["c1", "c3", "c5"],
      new Date("2026-02-01"),
    );
    // u1 (2026-03-18) and u3 (2026-04-09) are after; u2 (2026-01-15) is before
    expect(r.newSinceLastAssessment).toBe(2);
    expect(needsReassessment(r)).toBe(true);
  });

  it("does not flag re-assessment when all updates predate last assessment", () => {
    const r = summarizeImpact(
      updates,
      ["dpdp", "sebi_cscrf"],
      ["c1", "c5"],
      new Date("2026-12-31"),
    );
    expect(r.newSinceLastAssessment).toBe(0);
    expect(needsReassessment(r)).toBe(false);
  });

  it("returns an empty summary when the org has assessed nothing", () => {
    const r = summarizeImpact(updates, ["dpdp"], []);
    expect(r.impactedControlCount).toBe(0);
    expect(r.byFramework).toEqual({});
    expect(needsReassessment(r)).toBe(false);
  });
});

describe("isHidden (per-org ack state)", () => {
  const now = new Date("2026-06-07T00:00:00Z");

  it("never hides when there is no ack", () => {
    expect(isHidden(undefined, now)).toBe(false);
    expect(isHidden(null, now)).toBe(false);
  });

  it("never hides an acknowledged update", () => {
    expect(isHidden({ ackState: "acknowledge", snoozedUntil: null }, now)).toBe(
      false,
    );
  });

  it("hides an actively-snoozed update", () => {
    expect(
      isHidden(
        { ackState: "snooze", snoozedUntil: new Date("2026-06-14T00:00:00Z") },
        now,
      ),
    ).toBe(true);
  });

  it("re-surfaces a snoozed update once the snooze has expired", () => {
    expect(
      isHidden(
        { ackState: "snooze", snoozedUntil: new Date("2026-06-01T00:00:00Z") },
        now,
      ),
    ).toBe(false);
  });

  it("treats a snooze with no date as not hiding (defensive)", () => {
    expect(isHidden({ ackState: "snooze", snoozedUntil: null }, now)).toBe(
      false,
    );
  });

  it("always hides a dismissed update", () => {
    expect(isHidden({ ackState: "dismiss", snoozedUntil: null }, now)).toBe(
      true,
    );
  });
});
