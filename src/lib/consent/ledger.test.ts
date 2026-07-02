import { describe, it, expect } from "vitest";
import { currentConsents, grantStats, type LedgerEntry } from "./ledger";

const e = (
  subjectRef: string,
  purposeId: string,
  granted: boolean,
  iso: string,
): LedgerEntry => ({
  subjectRef,
  purposeId,
  granted,
  createdAt: new Date(iso),
});

describe("currentConsents", () => {
  it("takes the latest entry per subject+purpose", () => {
    const entries = [
      e("a@x.com", "p1", true, "2026-06-01"),
      e("a@x.com", "p1", false, "2026-06-05"), // withdrawal supersedes
    ];
    expect(currentConsents(entries)).toEqual([
      { subjectRef: "a@x.com", purposeId: "p1", granted: false },
    ]);
  });

  it("keeps separate subject+purpose pairs distinct", () => {
    const entries = [
      e("a@x.com", "p1", true, "2026-06-01"),
      e("a@x.com", "p2", false, "2026-06-01"),
      e("b@x.com", "p1", true, "2026-06-01"),
    ];
    expect(currentConsents(entries)).toHaveLength(3);
  });

  it("is order-independent (uses timestamps, not array order)", () => {
    const entries = [
      e("a@x.com", "p1", false, "2026-06-05"),
      e("a@x.com", "p1", true, "2026-06-01"),
    ];
    expect(currentConsents(entries)[0].granted).toBe(false);
  });
});

describe("grantStats", () => {
  const entries = [
    e("a@x.com", "p1", true, "2026-06-01"),
    e("b@x.com", "p1", true, "2026-06-01"),
    e("c@x.com", "p1", true, "2026-06-01"),
    e("c@x.com", "p1", false, "2026-06-09"), // c withdrew
    e("d@x.com", "p2", true, "2026-06-01"), // other purpose
  ];

  it("counts granted vs withdrawn for a purpose from current state", () => {
    expect(grantStats(entries, "p1")).toEqual({
      granted: 2,
      withdrawn: 1,
      rate: 67,
    });
  });

  it("returns zeros for a purpose with no entries", () => {
    expect(grantStats(entries, "nope")).toEqual({
      granted: 0,
      withdrawn: 0,
      rate: 0,
    });
  });
});
