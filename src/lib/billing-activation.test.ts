import { describe, it, expect, vi, afterEach, afterAll } from "vitest";
import {
  decideMandateActivation,
  debitPeriodEnd,
  provisionalPeriodEnd,
  isFirstDebitForMandate,
  decideFailedDebit,
  PROVISIONAL_WINDOW_MS,
  type ActivationSnapshot,
} from "./billing-activation";
import { validateDebitAmount } from "@/lib/billing";

// ── API-13: debit amount validation ──────────────────────────────────────────

describe("validateDebitAmount (API-13)", () => {
  const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

  afterEach(() => {
    warnSpy.mockClear();
    errorSpy.mockClear();
  });

  afterAll(() => {
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it("does not warn when debit matches the mandate amount", () => {
    validateDebitAmount({
      amountPaise: 400000,
      mandateAmountPaise: 400000,
      planKey: "professional",
      orgId: "org-1",
      cfPaymentId: "cf_1",
    });
    expect(warnSpy).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("warns when debit is 0 or negative", () => {
    validateDebitAmount({
      amountPaise: 0,
      mandateAmountPaise: 400000,
      planKey: "professional",
      orgId: "org-1",
      cfPaymentId: "cf_0",
    });
    expect(errorSpy).toHaveBeenCalledOnce();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it("warns when debit deviates >2x from the mandate amount", () => {
    // Debit is 3.75x the mandate — should warn.
    validateDebitAmount({
      amountPaise: 1500000,
      mandateAmountPaise: 400000,
      planKey: "professional",
      orgId: "org-1",
      cfPaymentId: "cf_big",
    });
    expect(warnSpy).toHaveBeenCalledOnce();
    expect(warnSpy.mock.calls[0]![0]).toContain("debit deviates >2x");
  });

  it("warns when debit is less than half the mandate amount", () => {
    validateDebitAmount({
      amountPaise: 150000,
      mandateAmountPaise: 400000,
      planKey: "professional",
      orgId: "org-1",
      cfPaymentId: "cf_small",
    });
    expect(warnSpy).toHaveBeenCalledOnce();
  });

  it("does not warn when mandate amount is unknown", () => {
    validateDebitAmount({
      amountPaise: 400000,
      mandateAmountPaise: null,
      planKey: "professional",
      orgId: "org-1",
      cfPaymentId: "cf_nomandate",
    });
    expect(warnSpy).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("does not warn for a small discount (ratio within 0.5–3)", () => {
    // 10% discount = 360000 / 400000 = 0.9 → within range.
    validateDebitAmount({
      amountPaise: 360000,
      mandateAmountPaise: 400000,
      planKey: "professional",
      orgId: "org-1",
      cfPaymentId: "cf_discounted",
    });
    expect(warnSpy).not.toHaveBeenCalled();
  });
});

function snap(partial: Partial<ActivationSnapshot>): ActivationSnapshot {
  return {
    status: "active",
    planKey: "professional",
    currentPeriodEnd: null,
    activatedMandateId: null,
    lastDebitPaymentId: null,
    ...partial,
  };
}

const now = new Date("2026-11-24T00:00:00Z");
const MANDATE = "sub_professional_mo_org1_abcd1234";

describe("decideMandateActivation (API-03 / API-04)", () => {
  it("grants only a short provisional window on authorisation, not a full cycle", () => {
    const d = decideMandateActivation(
      snap({}),
      MANDATE,
      now,
      "professional",
      "monthly",
      new Date(now.getTime() + 24 * 3600e3), // first real charge is ~24h out
    );
    expect(d.activate).toBe(true);
    if (d.activate) {
      // Provisional end == the scheduled first-charge time, NOT now + 1 month.
      expect(d.currentPeriodEnd.getTime()).toBe(now.getTime() + 24 * 3600e3);
      expect(d.provisional).toBe(true);
      expect(d.setActivatedMandateId).toBe(MANDATE);
      // A full cycle would be now + 1 month; the provisional window is far
      // shorter, so it must not have opened a full paid period.
      expect(d.currentPeriodEnd.getTime()).toBeLessThan(
        now.getTime() + 30 * 24 * 3600e3,
      );
    }
  });

  it("never shrinks an existing paid period (keeps the later of the two)", () => {
    const existingEnd = new Date(now.getTime() + 20 * 24 * 3600e3); // paid 20 more days
    const d = decideMandateActivation(
      snap({ currentPeriodEnd: existingEnd }),
      "sub_other_mandate",
      now,
      "starter",
      "monthly",
      new Date(now.getTime() + 24 * 3600e3),
    );
    expect(d.activate).toBe(true);
    if (d.activate) {
      // The first-charge time is in the past relative to the paid end → keep the paid end.
      expect(d.currentPeriodEnd.getTime()).toBe(existingEnd.getTime());
    }
  });

  it("refuses to re-activate the same mandate (replay protection)", () => {
    const d = decideMandateActivation(
      snap({
        activatedMandateId: MANDATE,
        currentPeriodEnd: new Date(now.getTime() + 24 * 3600e3),
      }),
      MANDATE,
      now,
      "professional",
      "monthly",
      new Date(now.getTime() + 24 * 3600e3),
    );
    expect(d).toEqual({ activate: false, reason: "already-activated" });
  });

  it("falls back to a fixed provisional window when no first-charge time is known", () => {
    const d = decideMandateActivation(snap({}), MANDATE, now, "starter", "monthly");
    expect(d.activate).toBe(true);
    if (d.activate) {
      expect(d.currentPeriodEnd.getTime()).toBe(now.getTime() + PROVISIONAL_WINDOW_MS);
    }
  });
});

describe("provisionalPeriodEnd", () => {
  it("is the later of the first-charge time and the existing end", () => {
    const existing = new Date(now.getTime() + 100);
    expect(provisionalPeriodEnd(now, new Date(now.getTime() + 50), existing).getTime()).toBe(
      existing.getTime(),
    );
  });
  it("uses the fallback window when first-charge time is null", () => {
    expect(provisionalPeriodEnd(now, null, null).getTime()).toBe(
      now.getTime() + PROVISIONAL_WINDOW_MS,
    );
  });
});

describe("debitPeriodEnd (API-06: one cycle per debit, never shrink)", () => {
  it("first debit opens one cycle from the later of now / provisional end", () => {
    // Provisional end set at authorisation (~24h out). First debit lands ~now.
    const provEnd = new Date(now.getTime() + 24 * 3600e3);
    const end = debitPeriodEnd(now, "monthly", provEnd);
    // Anchored at the provisional end + one month — exactly one cycle of paid
    // access; not a full extra month on top of a full paid cycle.
    const plusOneMonth = new Date(provEnd);
    plusOneMonth.setMonth(plusOneMonth.getMonth() + 1);
    expect(end.getTime()).toBe(plusOneMonth.getTime());
  });

  it("does not extend from a lapsed end (falls back to now)", () => {
    const lapsed = new Date(now.getTime() - 10 * 24 * 3600e3);
    const end = debitPeriodEnd(now, "monthly", lapsed);
    const fromNow = new Date(now);
    fromNow.setMonth(fromNow.getMonth() + 1);
    expect(end.getTime()).toBe(fromNow.getTime());
  });

  it("renewal extends from the current paid end", () => {
    const paidEnd = new Date(now.getTime() + 5 * 24 * 3600e3);
    const end = debitPeriodEnd(now, "monthly", paidEnd);
    // + one month from the paid end.
    expect(end.getTime()).toBeGreaterThan(paidEnd.getTime());
  });

  it("annual adds a year, not a month", () => {
    const end = debitPeriodEnd(now, "annual", null);
    expect(end.getFullYear()).toBe(now.getFullYear() + 1);
  });
});

describe("isFirstDebitForMandate", () => {
  it("true until the mandate records a successful debit", () => {
    expect(isFirstDebitForMandate(snap({}))).toBe(true);
    expect(isFirstDebitForMandate(snap({ lastDebitPaymentId: "cf_1" }))).toBe(false);
  });
});

describe("decideFailedDebit (API-03: grace measured from the failed charge)", () => {
  it("clamps a never-paid provisional period to the failure time", () => {
    const d = decideFailedDebit(
      snap({ currentPeriodEnd: new Date(now.getTime() + 24 * 3600e3) }),
      now,
    );
    expect(d).toEqual({ clampPeriodEnd: true, periodEnd: now, reason: "never-paid" });
  });

  it("leaves a paid period's end to the renewal grace", () => {
    const d = decideFailedDebit(
      snap({ lastDebitPaymentId: "cf_1", currentPeriodEnd: new Date(now.getTime() + 5 * 24 * 3600e3) }),
      now,
    );
    expect(d).toEqual({ clampPeriodEnd: false, reason: "paid" });
  });
});
