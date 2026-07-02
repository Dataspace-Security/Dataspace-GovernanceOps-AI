import { describe, it, expect } from "vitest";
import { withdrawalErasureDecision } from "./withdrawal";
import type { LedgerEntry } from "./ledger";

const t = (min: number) => new Date(2026, 5, 1, 10, min);
const entry = (
  subjectRef: string,
  purposeId: string,
  granted: boolean,
  at: number,
): LedgerEntry => ({ subjectRef, purposeId, granted, createdAt: t(at) });

const HOLD_POLICY = {
  trigger: "consent_withdrawn",
  scope: "purpose",
  targetRef: "p1",
  legalHold: true,
};

describe("withdrawalErasureDecision", () => {
  it("creates an erasure item when the last granted purpose is withdrawn", () => {
    const entries = [entry("s1", "p1", true, 0), entry("s1", "p1", false, 5)];
    expect(withdrawalErasureDecision(entries, "s1", "p1", [])).toBe(
      "create_erasure",
    );
  });

  it("skips when another purpose is still granted (remaining basis)", () => {
    const entries = [
      entry("s1", "p1", true, 0),
      entry("s1", "p2", true, 1),
      entry("s1", "p1", false, 5),
    ];
    expect(withdrawalErasureDecision(entries, "s1", "p1", [])).toBe(
      "skip_other_basis",
    );
  });

  it("a withdrawn-then-regranted other purpose still counts as basis (latest wins)", () => {
    const entries = [
      entry("s1", "p2", false, 0),
      entry("s1", "p2", true, 2),
      entry("s1", "p1", false, 5),
    ];
    expect(withdrawalErasureDecision(entries, "s1", "p1", [])).toBe(
      "skip_other_basis",
    );
  });

  it("ignores other subjects' grants", () => {
    const entries = [entry("s2", "p2", true, 0), entry("s1", "p1", false, 5)];
    expect(withdrawalErasureDecision(entries, "s1", "p1", [])).toBe(
      "create_erasure",
    );
  });

  // ── Forgery guard (unverified public withdrawals) ─────────────────────────
  it("requirePriorGrant skips a subject that never granted anything", () => {
    const entries = [entry("s1", "p1", false, 5)];
    expect(
      withdrawalErasureDecision(entries, "s1", "p1", [], {
        requirePriorGrant: true,
      }),
    ).toBe("skip_never_granted");
  });

  it("requirePriorGrant passes once any historical grant exists", () => {
    const entries = [entry("s1", "p1", true, 0), entry("s1", "p1", false, 5)];
    expect(
      withdrawalErasureDecision(entries, "s1", "p1", [], {
        requirePriorGrant: true,
      }),
    ).toBe("create_erasure");
  });

  it("without requirePriorGrant (verified paths) a bare withdrawal still creates", () => {
    const entries = [entry("s1", "p1", false, 5)];
    expect(withdrawalErasureDecision(entries, "s1", "p1", [])).toBe(
      "create_erasure",
    );
  });

  // ── Legal-hold matching ────────────────────────────────────────────────────
  it("honours a purpose-scoped consent_withdrawn legal hold by id", () => {
    const entries = [entry("s1", "p1", false, 5)];
    expect(withdrawalErasureDecision(entries, "s1", "p1", [HOLD_POLICY])).toBe(
      "skip_legal_hold",
    );
  });

  it("honours a hold targeting the purpose's display key/name (alias, case-insensitive)", () => {
    const entries = [entry("s1", "cuid123", false, 5)];
    expect(
      withdrawalErasureDecision(
        entries,
        "s1",
        "cuid123",
        [{ ...HOLD_POLICY, targetRef: " Marketing Emails " }],
        { purposeAliases: ["marketing emails"] },
      ),
    ).toBe("skip_legal_hold");
  });

  it("honours an org-wide (null targetRef) legal hold, any scope", () => {
    const entries = [entry("s1", "p1", false, 5)];
    expect(
      withdrawalErasureDecision(entries, "s1", "p1", [
        { ...HOLD_POLICY, scope: "category", targetRef: null },
      ]),
    ).toBe("skip_legal_hold");
  });

  it("a non-hold consent_withdrawn policy does not block erasure", () => {
    const entries = [entry("s1", "p1", false, 5)];
    expect(
      withdrawalErasureDecision(entries, "s1", "p1", [
        { ...HOLD_POLICY, legalHold: false },
      ]),
    ).toBe("create_erasure");
  });

  it("a hold policy scoped to a DIFFERENT purpose does not block", () => {
    const entries = [entry("s1", "p1", false, 5)];
    expect(
      withdrawalErasureDecision(entries, "s1", "p1", [
        { ...HOLD_POLICY, targetRef: "p9" },
      ]),
    ).toBe("create_erasure");
  });
});
