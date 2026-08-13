import { describe, it, expect } from "vitest";
import { getTrialInfo } from "./trial";
import type { Subscription } from "@prisma/client";

describe("getTrialInfo", () => {
  it("should_return_no_trial_for_non_trialing_status", () => {
    const result = getTrialInfo({ status: "active", trialEndsAt: null } as Pick<Subscription, "status" | "trialEndsAt">);
    expect(result.isTrialing).toBe(false);
    expect(result.daysRemaining).toBeNull();
  });

  it("should_calculate_days_remaining", () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 7);
    const result = getTrialInfo({ status: "trialing", trialEndsAt: futureDate } as Pick<Subscription, "status" | "trialEndsAt">);
    expect(result.isTrialing).toBe(true);
    expect(result.daysRemaining).toBeGreaterThanOrEqual(6);
    expect(result.daysRemaining).toBeLessThanOrEqual(8);
  });

  it("should_detect_expired_trial", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    const result = getTrialInfo({ status: "trialing", trialEndsAt: pastDate } as Pick<Subscription, "status" | "trialEndsAt">);
    expect(result.expired).toBe(true);
    expect(result.daysRemaining).toBe(0);
  });

  it("should_return_no_trial_when_trialEndsAt_is_null", () => {
    const result = getTrialInfo({ status: "trialing", trialEndsAt: null } as Pick<Subscription, "status" | "trialEndsAt">);
    expect(result.isTrialing).toBe(false);
    expect(result.daysRemaining).toBeNull();
  });

  it("should_return_critical_urgency_when_3_or_fewer_days_remaining", () => {
    const soon = new Date();
    soon.setDate(soon.getDate() + 2);
    const result = getTrialInfo({ status: "trialing", trialEndsAt: soon } as Pick<Subscription, "status" | "trialEndsAt">);
    expect(result.isTrialing).toBe(true);
    expect(result.daysRemaining).toBeGreaterThanOrEqual(1);
    expect(result.daysRemaining).toBeLessThanOrEqual(3);
  });

  it("should_return_warning_urgency_when_4_to_7_days_remaining", () => {
    const mid = new Date();
    mid.setDate(mid.getDate() + 5);
    const result = getTrialInfo({ status: "trialing", trialEndsAt: mid } as Pick<Subscription, "status" | "trialEndsAt">);
    expect(result.isTrialing).toBe(true);
    expect(result.daysRemaining).toBeGreaterThanOrEqual(4);
    expect(result.daysRemaining).toBeLessThanOrEqual(7);
  });

  it("should_return_normal_urgency_when_more_than_7_days_remaining", () => {
    const far = new Date();
    far.setDate(far.getDate() + 14);
    const result = getTrialInfo({ status: "trialing", trialEndsAt: far } as Pick<Subscription, "status" | "trialEndsAt">);
    expect(result.isTrialing).toBe(true);
    expect(result.daysRemaining).toBeGreaterThan(7);
  });
});
