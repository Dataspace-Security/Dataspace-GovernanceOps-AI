import { describe, it, expect } from "vitest";
import {
  classifyPlanChange,
  classifyPlanSelection,
  planChangeBlockedReason,
} from "./billing-plan-change";

describe("plan change rules", () => {
  it("blocks selecting the same plan", () => {
    expect(classifyPlanChange("starter", "starter")).toBe("same");
    expect(planChangeBlockedReason("professional", "professional")).toBe(
      "You are already on this plan.",
    );
  });

  it("allows upgrades only", () => {
    expect(classifyPlanChange("free", "starter")).toBe("upgrade");
    expect(classifyPlanChange("starter", "professional")).toBe("upgrade");
    expect(classifyPlanChange("professional", "enterprise")).toBe("upgrade");
    expect(planChangeBlockedReason("starter", "professional")).toBeNull();
  });

  it("allows downgrades (processed immediately, takes effect next cycle)", () => {
    expect(classifyPlanChange("enterprise", "professional")).toBe("downgrade");
    expect(classifyPlanChange("professional", "starter")).toBe("downgrade");
    expect(planChangeBlockedReason("enterprise", "starter")).toBeNull();
    expect(planChangeBlockedReason("professional", "free")).toBeNull();
  });

  it("blocks same plan on a different billing cycle", () => {
    expect(
      classifyPlanSelection(
        "starter",
        "monthly",
        "starter",
        "annual",
      ),
    ).toBe("same-plan-other-cycle");

    expect(
      planChangeBlockedReason("starter", "starter", "monthly", "annual"),
    ).toMatch(/already on starter \(monthly\)/i);
  });

  it("marks exact plan + cycle as current", () => {
    expect(
      classifyPlanSelection(
        "professional",
        "annual",
        "professional",
        "annual",
      ),
    ).toBe("current");
  });
});
