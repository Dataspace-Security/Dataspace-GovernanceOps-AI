import { describe, it, expect } from "vitest";
import {
  statusFromEvent,
  grantsPaidPlan,
  grantIsActive,
  razorpayModeFor,
  goLiveIssues,
} from "./billing-status";

describe("statusFromEvent", () => {
  it("maps Razorpay subscription events to statuses", () => {
    expect(statusFromEvent("subscription.activated")).toBe("active");
    expect(statusFromEvent("subscription.charged")).toBe("active");
    expect(statusFromEvent("subscription.authenticated")).toBe("trialing");
    expect(statusFromEvent("subscription.halted")).toBe("past_due");
    expect(statusFromEvent("subscription.cancelled")).toBe("canceled");
    expect(statusFromEvent("subscription.completed")).toBe("canceled");
  });
  it("returns undefined for unknown / missing events (ignored)", () => {
    expect(statusFromEvent("payment.captured")).toBeUndefined();
    expect(statusFromEvent(undefined)).toBeUndefined();
    expect(statusFromEvent(null)).toBeUndefined();
  });
});

describe("grantsPaidPlan (downgrade re-gating)", () => {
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
    expect(
      grantIsActive({ status: "canceled", trialEndsAt: null }, now),
    ).toBe(false);
  });

  it("keeps a trialing subscription valid until trialEndsAt passes", () => {
    expect(
      grantIsActive({ status: "trialing", trialEndsAt: future }, now),
    ).toBe(true);
  });

  it("lapses a trialing subscription once trialEndsAt is in the past", () => {
    expect(
      grantIsActive({ status: "trialing", trialEndsAt: past }, now),
    ).toBe(false);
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
});

describe("razorpayModeFor", () => {
  it("detects live / test / disabled", () => {
    expect(razorpayModeFor("rzp_live_abc", "sec")).toBe("live");
    expect(razorpayModeFor("rzp_test_abc", "sec")).toBe("test");
    expect(razorpayModeFor("", "sec")).toBe("disabled");
    expect(razorpayModeFor("rzp_live_abc", "")).toBe("disabled");
    expect(razorpayModeFor(undefined, undefined)).toBe("disabled");
  });
});

describe("goLiveIssues", () => {
  it("is clean only with live keys + webhook + public key", () => {
    expect(
      goLiveIssues({
        keyId: "rzp_live_abc",
        keySecret: "sec",
        webhookSecret: "whsec",
        publicKeyId: "rzp_live_abc",
      }),
    ).toEqual([]);
  });
  it("flags test keys, missing webhook secret and missing public key", () => {
    const issues = goLiveIssues({
      keyId: "rzp_test_abc",
      keySecret: "sec",
      webhookSecret: "",
      publicKeyId: "",
    });
    expect(issues).toHaveLength(3);
    expect(issues.some((i) => /TEST keys/.test(i))).toBe(true);
    expect(issues.some((i) => /WEBHOOK_SECRET/.test(i))).toBe(true);
    expect(issues.some((i) => /NEXT_PUBLIC_RAZORPAY_KEY_ID/.test(i))).toBe(
      true,
    );
  });
  it("flags missing keys entirely", () => {
    const issues = goLiveIssues({});
    expect(issues.some((i) => /KEY_ID/.test(i))).toBe(true);
  });
});
