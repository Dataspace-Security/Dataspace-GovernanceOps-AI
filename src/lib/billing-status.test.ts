import { describe, it, expect } from "vitest";
import {
  grantsPaidPlan,
  grantIsActive,
  RENEWAL_GRACE_DAYS,
} from "./billing-status";

describe("grantsPaidPlan", () => {
  it("grants the paid plan only while active or trialing", () => {
    expect(grantsPaidPlan("active")).toBe(true);
    expect(grantsPaidPlan("trialing")).toBe(true);
  });
  it("re-gates to Free on cancel / past-due / unknown", () => {
    expect(grantsPaidPlan("past_due")).toBe(false);
    expect(grantsPaidPlan("canceled")).toBe(false);
    expect(grantsPaidPlan("whatever")).toBe(false);
  });
});

describe("grantIsActive (manual comp-grant expiry)", () => {
  const now = new Date("2026-06-14T00:00:00Z");
  const future = new Date("2026-12-31T00:00:00Z");
  const past = new Date("2026-01-01T00:00:00Z");

  it("treats a perpetual grant (no expiry) like grantsPaidPlan", () => {
    expect(grantIsActive({ status: "active", compExpiresAt: null }, now)).toBe(
      true,
    );
    expect(grantIsActive({ status: "active" }, now)).toBe(true);
    expect(
      grantIsActive({ status: "canceled", compExpiresAt: null }, now),
    ).toBe(false);
  });

  it("keeps an active grant valid until its expiry passes", () => {
    expect(
      grantIsActive({ status: "active", compExpiresAt: future }, now),
    ).toBe(true);
  });

  it("lapses an active grant once the expiry is in the past", () => {
    expect(grantIsActive({ status: "active", compExpiresAt: past }, now)).toBe(
      false,
    );
  });

  it("accepts ISO-string expiries (as they arrive from the DB/JSON)", () => {
    expect(
      grantIsActive(
        { status: "active", compExpiresAt: past.toISOString() },
        now,
      ),
    ).toBe(false);
    expect(
      grantIsActive(
        { status: "active", compExpiresAt: future.toISOString() },
        now,
      ),
    ).toBe(true);
  });
});

describe("grantIsActive (trial expiry)", () => {
  const now = new Date("2026-06-14T00:00:00Z");
  const future = new Date("2026-12-31T00:00:00Z");
  const past = new Date("2026-01-01T00:00:00Z");

  it("treats a non-trial subscription (no trialEndsAt) like grantsPaidPlan", () => {
    expect(grantIsActive({ status: "active", trialEndsAt: null }, now)).toBe(
      true,
    );
    expect(grantIsActive({ status: "active" }, now)).toBe(true);
    expect(grantIsActive({ status: "canceled", trialEndsAt: null }, now)).toBe(
      false,
    );
  });

  it("keeps a trialing subscription valid until trialEndsAt passes", () => {
    expect(
      grantIsActive({ status: "trialing", trialEndsAt: future }, now),
    ).toBe(true);
  });

  it("lapses a trialing subscription once trialEndsAt is in the past", () => {
    expect(grantIsActive({ status: "trialing", trialEndsAt: past }, now)).toBe(
      false,
    );
  });

  it("lapses a trialing subscription on the exact expiry moment (boundary)", () => {
    const boundary = new Date(now.getTime());
    expect(
      grantIsActive({ status: "trialing", trialEndsAt: boundary }, now),
    ).toBe(false);
  });

  it("accepts ISO-string trial end dates (as they arrive from the DB/JSON)", () => {
    expect(
      grantIsActive(
        { status: "trialing", trialEndsAt: past.toISOString() },
        now,
      ),
    ).toBe(false);
    expect(
      grantIsActive(
        { status: "trialing", trialEndsAt: future.toISOString() },
        now,
      ),
    ).toBe(true);
  });

  it("ignores trialEndsAt when status already re-gates (e.g. canceled)", () => {
    expect(
      grantIsActive({ status: "canceled", trialEndsAt: future }, now),
    ).toBe(false);
  });

  it("keeps an active paid plan when trialEndsAt is past (trial-used marker)", () => {
    expect(grantIsActive({ status: "active", trialEndsAt: past }, now)).toBe(
      true,
    );
  });
});

describe("grantIsActive (Autopay renewal lapse)", () => {
  const day = 24 * 60 * 60 * 1000;
  const now = new Date("2026-10-01T00:00:00Z");
  const periodEnd = new Date(now.getTime() - 1 * day); // ended yesterday

  it("keeps a real mandate active during the renewal grace window", () => {
    expect(
      grantIsActive(
        {
          status: "active",
          currentPeriodEnd: periodEnd,
          cashfreeSubscriptionId: "sub_x",
        },
        now,
      ),
    ).toBe(true);
  });

  it("lapses a real mandate once the grace window has passed", () => {
    const longAgo = new Date(now.getTime() - (RENEWAL_GRACE_DAYS + 1) * day);
    expect(
      grantIsActive(
        {
          status: "active",
          currentPeriodEnd: longAgo,
          cashfreeSubscriptionId: "sub_x",
        },
        now,
      ),
    ).toBe(false);
  });

  it("lapses a manual / comp grant on currentPeriodEnd even without a mandate (close loophole)", () => {
    const longAgo = new Date(now.getTime() - 400 * day);
    expect(
      grantIsActive(
        {
          status: "active",
          currentPeriodEnd: longAgo,
          cashfreeSubscriptionId: null,
        },
        now,
      ),
    ).toBe(false);
  });

  it("stays active within the current period for a manual grant", () => {
    const future = new Date(now.getTime() + 30 * day);
    expect(
      grantIsActive(
        {
          status: "active",
          currentPeriodEnd: future,
          cashfreeSubscriptionId: null,
        },
        now,
      ),
    ).toBe(true);
  });
});

describe("grantIsActive (past_due grace)", () => {
  const day = 24 * 60 * 60 * 1000;
  const now = new Date("2026-10-01T00:00:00Z");
  it("keeps access while a failed renewal is inside the grace window", () => {
    expect(
      grantIsActive(
        { status: "past_due", currentPeriodEnd: new Date(now.getTime() - day) },
        now,
      ),
    ).toBe(true);
  });
  it("lapses a failed renewal after the grace window", () => {
    expect(
      grantIsActive(
        {
          status: "past_due",
          currentPeriodEnd: new Date(
            now.getTime() - (RENEWAL_GRACE_DAYS + 1) * day,
          ),
        },
        now,
      ),
    ).toBe(false);
  });
});
