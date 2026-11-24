import { describe, it, expect } from "vitest";
import { trialFinalizationOutcome } from "./billing-trial-finalize";
import { buildMandateId } from "./payments/mandate-id";

describe("trialFinalizationOutcome (API-01)", () => {
  const ORG = "org_acme_0001";

  it("falls to Free when a trial ends with no pending plan", () => {
    expect(
      trialFinalizationOutcome({
        pendingPlanKey: null,
        cashfreeSubscriptionId: null,
      }),
    ).toEqual({
      activate: false,
      planKey: "free",
    });
  });

  it("falls to Free when the pending plan is explicitly free", () => {
    expect(
      trialFinalizationOutcome({
        pendingPlanKey: "free",
        cashfreeSubscriptionId: null,
      }),
    ).toEqual({ activate: false, planKey: "free" });
  });

  it("does NOT activate a paid plan that has no mandate (the API-01 exploit)", () => {
    // Scheduling a downgrade during a trial writes a paid pendingPlanKey with
    // no Cashfree mandate. Ending the trial must not grant a free paid plan.
    expect(
      trialFinalizationOutcome({
        pendingPlanKey: "starter",
        cashfreeSubscriptionId: null,
      }),
    ).toEqual({ activate: false, planKey: "free" });
  });

  it("activates a purchased plan only when a matching mandate exists", () => {
    // A real purchase during trial records a mandate for the bought plan.
    const mandate = buildMandateId({
      planKey: "professional",
      billingCycle: "monthly",
      orgId: ORG,
      unique: "abc",
    });
    expect(
      trialFinalizationOutcome({
        pendingPlanKey: "professional",
        cashfreeSubscriptionId: mandate,
      }),
    ).toEqual({ activate: true, planKey: "professional" });
  });

  it("does not activate a pending plan when the mandate is for a different plan", () => {
    // Mandate was for enterprise but the pending plan is starter → no match.
    const mandate = buildMandateId({
      planKey: "enterprise",
      billingCycle: "annual",
      orgId: ORG,
      unique: "abc",
    });
    expect(
      trialFinalizationOutcome({
        pendingPlanKey: "starter",
        cashfreeSubscriptionId: mandate,
      }),
    ).toEqual({ activate: false, planKey: "free" });
  });

  it("ignores unparseable mandate ids", () => {
    expect(
      trialFinalizationOutcome({
        pendingPlanKey: "professional",
        cashfreeSubscriptionId: "garbage-mandate-id",
      }),
    ).toEqual({ activate: false, planKey: "free" });
  });
});
