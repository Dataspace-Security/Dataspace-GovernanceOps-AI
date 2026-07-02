import { describe, it, expect } from "vitest";
import {
  staleConsents,
  staleCountByPurpose,
  type VersionedEntry,
} from "./reconsent";

const e = (
  subjectRef: string,
  purposeId: string,
  granted: boolean,
  noticeVersion: number,
  iso: string,
): VersionedEntry => ({
  subjectRef,
  purposeId,
  granted,
  noticeVersion,
  createdAt: new Date(iso),
});

const versions = new Map([
  ["p1", 2],
  ["p2", 1],
]);

describe("staleConsents", () => {
  it("flags a grant given against an older notice version", () => {
    const stale = staleConsents(
      [e("a@x", "p1", true, 1, "2026-06-01")],
      versions,
    );
    expect(stale).toEqual([
      {
        subjectRef: "a@x",
        purposeId: "p1",
        consentedVersion: 1,
        currentVersion: 2,
      },
    ]);
  });

  it("does not flag a grant on the current version", () => {
    expect(
      staleConsents([e("a@x", "p1", true, 2, "2026-06-01")], versions),
    ).toEqual([]);
  });

  it("does not flag a withdrawal even on an old version", () => {
    expect(
      staleConsents([e("a@x", "p1", false, 1, "2026-06-01")], versions),
    ).toEqual([]);
  });

  it("uses the latest entry per subject+purpose (re-grant clears stale)", () => {
    const stale = staleConsents(
      [
        e("a@x", "p1", true, 1, "2026-06-01"), // old version grant
        e("a@x", "p1", true, 2, "2026-06-10"), // re-granted on current
      ],
      versions,
    );
    expect(stale).toEqual([]);
  });

  it("defaults missing purpose versions to 1 (never stale)", () => {
    expect(
      staleConsents([e("a@x", "p9", true, 1, "2026-06-01")], versions),
    ).toEqual([]);
  });
});

describe("staleCountByPurpose", () => {
  it("tallies stale grants per purpose", () => {
    const stale = staleConsents(
      [
        e("a@x", "p1", true, 1, "2026-06-01"),
        e("b@x", "p1", true, 1, "2026-06-01"),
      ],
      versions,
    );
    expect(staleCountByPurpose(stale).get("p1")).toBe(2);
  });
});
