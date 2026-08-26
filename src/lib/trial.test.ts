import { describe, it, expect } from "vitest";
import { getTrialInfo, getTrialUrgency } from "./trial";
import type { PlanKey, Subscription } from "@prisma/client";

type SubPick = Pick<Subscription, "status" | "trialEndsAt" | "planKey">;

function sub(
  overrides: Partial<SubPick> & Pick<SubPick, "status">,
): SubPick {
  return {
    planKey: "professional" as PlanKey,
    trialEndsAt: null,
    ...overrides,
  };
}

describe("getTrialInfo", () => {
  it("should_return_no_trial_for_non_trialing_status", () => {
    const result = getTrialInfo(sub({ status: "active", planKey: "free" }));
    expect(result.isTrialing).toBe(false);
    expect(result.daysRemaining).toBeNull();
    expect(result.expired).toBe(false);
    expect(result.endsAt).toBeNull();
  });

  it("should_calculate_days_remaining", () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 7);
    const result = getTrialInfo(
      sub({ status: "trialing", trialEndsAt: futureDate }),
    );
    expect(result.isTrialing).toBe(true);
    expect(result.daysRemaining).toBeGreaterThanOrEqual(6);
    expect(result.daysRemaining).toBeLessThanOrEqual(8);
    expect(result.endsAt).toBe(futureDate.toISOString());
  });

  it("should_detect_expired_trial_while_still_trialing", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    const result = getTrialInfo(
      sub({ status: "trialing", trialEndsAt: pastDate }),
    );
    expect(result.expired).toBe(true);
    expect(result.isTrialing).toBe(false);
    expect(result.daysRemaining).toBe(0);
    expect(result.endsAt).toBe(pastDate.toISOString());
  });

  it("should_detect_expired_trial_after_moved_to_free", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    const result = getTrialInfo(
      sub({
        status: "active",
        planKey: "free",
        trialEndsAt: pastDate,
      }),
    );
    expect(result.expired).toBe(true);
    expect(result.isTrialing).toBe(false);
    expect(result.endsAt).toBe(pastDate.toISOString());
  });

  it("should_not_show_expired_after_paid_conversion", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    const result = getTrialInfo(
      sub({
        status: "active",
        planKey: "professional",
        trialEndsAt: pastDate,
      }),
    );
    expect(result.expired).toBe(false);
    expect(result.isTrialing).toBe(false);
    expect(result.daysRemaining).toBeNull();
  });

  it("should_return_no_trial_when_trialEndsAt_is_null", () => {
    const result = getTrialInfo(sub({ status: "trialing", trialEndsAt: null }));
    expect(result.isTrialing).toBe(false);
    expect(result.daysRemaining).toBeNull();
    expect(result.endsAt).toBeNull();
  });

  it("should_return_critical_urgency_when_2_or_fewer_days_remaining", () => {
    expect(getTrialUrgency(2)).toBe("critical");
    expect(getTrialUrgency(1)).toBe("critical");
  });

  it("should_return_warning_urgency_when_3_to_4_days_remaining", () => {
    expect(getTrialUrgency(3)).toBe("warning");
    expect(getTrialUrgency(4)).toBe("warning");
  });

  it("should_return_normal_urgency_when_more_than_4_days_remaining", () => {
    expect(getTrialUrgency(5)).toBe("normal");
    expect(getTrialUrgency(7)).toBe("normal");
  });
});
