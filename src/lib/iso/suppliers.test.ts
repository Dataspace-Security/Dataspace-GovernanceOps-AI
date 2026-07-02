import { describe, it, expect } from "vitest";
import {
  suppliersRollup,
  isSupplierReviewOverdue,
  nextSupplierReviewDue,
  accessesSensitiveData,
  isCriticalSupplier,
  supplierReviewItems,
  type SupplierLite,
} from "./suppliers";

const NOW = new Date("2026-06-17T00:00:00Z");

const sup = (over: Partial<SupplierLite> = {}): SupplierLite => ({
  tier: "medium",
  dataAccess: "internal",
  agreementInPlace: true,
  lastReviewedAt: new Date("2026-06-01T00:00:00Z"),
  reviewCadence: "annual",
  status: "active",
  ...over,
});

describe("supplier classification helpers", () => {
  it("treats critical and high tiers as critical", () => {
    expect(isCriticalSupplier("critical")).toBe(true);
    expect(isCriticalSupplier("high")).toBe(true);
    expect(isCriticalSupplier("medium")).toBe(false);
    expect(isCriticalSupplier("low")).toBe(false);
  });

  it("treats confidential/restricted as sensitive data access", () => {
    expect(accessesSensitiveData("confidential")).toBe(true);
    expect(accessesSensitiveData("restricted")).toBe(true);
    expect(accessesSensitiveData("internal")).toBe(false);
    expect(accessesSensitiveData("none")).toBe(false);
  });
});

describe("nextSupplierReviewDue / isSupplierReviewOverdue", () => {
  it("returns null (never due) when cadence is none", () => {
    expect(
      nextSupplierReviewDue(new Date("2020-01-01"), "none", NOW),
    ).toBeNull();
    expect(isSupplierReviewOverdue(sup({ reviewCadence: "none" }), NOW)).toBe(
      false,
    );
  });

  it("is due immediately when on a cadence but never reviewed", () => {
    expect(nextSupplierReviewDue(null, "annual", NOW)).toEqual(NOW);
    expect(
      isSupplierReviewOverdue(
        sup({ lastReviewedAt: null, reviewCadence: "annual" }),
        NOW,
      ),
    ).toBe(true);
  });

  it("computes the due date by adding the cadence interval", () => {
    const due = nextSupplierReviewDue(
      new Date("2026-01-01T00:00:00Z"),
      "quarterly",
      NOW,
    );
    expect(due?.toISOString().slice(0, 10)).toBe("2026-04-01");
  });

  it("flags an overdue review for an active supplier", () => {
    const overdue = sup({
      lastReviewedAt: new Date("2024-01-01T00:00:00Z"),
      reviewCadence: "annual",
    });
    expect(isSupplierReviewOverdue(overdue, NOW)).toBe(true);
  });

  it("does not flag a review for an inactive supplier", () => {
    expect(
      isSupplierReviewOverdue(
        sup({ status: "terminated", lastReviewedAt: null }),
        NOW,
      ),
    ).toBe(false);
  });
});

describe("suppliersRollup", () => {
  it("counts only active suppliers and reports a clean register", () => {
    const r = suppliersRollup(
      [
        sup({ tier: "critical", dataAccess: "restricted" }),
        sup({ tier: "low", agreementInPlace: true }),
        sup({ status: "terminated", agreementInPlace: false }),
      ],
      NOW,
    );
    expect(r.total).toBe(3);
    expect(r.active).toBe(2);
    expect(r.critical).toBe(1);
    expect(r.sensitive).toBe(1);
    expect(r.withAgreement).toBe(2);
    expect(r.withoutAgreement).toBe(0);
    expect(r.agreementPct).toBe(100);
    expect(r.overdueReviews).toBe(0);
    expect(r.hasRegister).toBe(true);
  });

  it("surfaces the 5.20 agreement gap and overdue 5.22 reviews", () => {
    const r = suppliersRollup(
      [
        sup({ agreementInPlace: false }),
        sup({
          agreementInPlace: false,
          lastReviewedAt: null,
          reviewCadence: "annual",
        }),
      ],
      NOW,
    );
    expect(r.active).toBe(2);
    expect(r.withAgreement).toBe(0);
    expect(r.withoutAgreement).toBe(2);
    expect(r.agreementPct).toBe(0);
    expect(r.overdueReviews).toBe(1);
  });

  it("returns byTier in catalog order, present buckets only, active only", () => {
    const r = suppliersRollup(
      [
        sup({ tier: "low" }),
        sup({ tier: "critical" }),
        sup({ tier: "critical" }),
        sup({ tier: "high", status: "terminated" }),
      ],
      NOW,
    );
    expect(r.byTier).toEqual([
      { tier: "critical", count: 2 },
      { tier: "low", count: 1 },
    ]);
  });

  it("reports an empty register as 100% agreement coverage", () => {
    const r = suppliersRollup([], NOW);
    expect(r.active).toBe(0);
    expect(r.agreementPct).toBe(100);
    expect(r.hasRegister).toBe(false);
    expect(r.byTier).toEqual([]);
  });
});

describe("supplierReviewItems", () => {
  const row = (over: Record<string, unknown> = {}) => ({
    id: "s1",
    name: "Acme Cloud",
    ownerRole: "Head of IT",
    status: "active",
    reviewCadence: "annual",
    lastReviewedAt: new Date("2026-01-01T00:00:00Z"),
    ...over,
  });

  it("emits one prefixed calendar item per active supplier on a cadence", () => {
    const items = supplierReviewItems([row()], NOW);
    expect(items).toHaveLength(1);
    expect(items[0].id).toBe("sup-s1");
    expect(items[0].type).toBe("supplier_review");
    expect(items[0].title).toContain("Acme Cloud");
    expect(items[0].ownerRole).toBe("Head of IT");
  });

  it("skips suppliers with no cadence and inactive suppliers", () => {
    const items = supplierReviewItems(
      [
        row({ id: "a", reviewCadence: "none" }),
        row({ id: "b", status: "terminated" }),
      ],
      NOW,
    );
    expect(items).toHaveLength(0);
  });

  it("marks an overdue review item as overdue", () => {
    const items = supplierReviewItems(
      [row({ lastReviewedAt: new Date("2024-01-01T00:00:00Z") })],
      NOW,
    );
    expect(items[0].status).toBe("overdue");
  });
});
