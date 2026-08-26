import { describe, it, expect } from "vitest";
import {
  buildSubscriptionOrderId,
  orderBelongsToOrg,
  parseSubscriptionOrderId,
} from "./subscription-order";

describe("subscription-order", () => {
  it("parses legacy short-org receipts", () => {
    const parsed = parseSubscriptionOrderId(
      "sub_professional_mo_gyol5279_1owz",
    );
    expect(parsed).toEqual({
      planKey: "professional",
      billingCycle: "monthly",
      orgRef: "gyol5279",
    });
  });

  it("parses full-org receipts", () => {
    const orgId = "cmtaesski000rjq0i5je730uf";
    const orderId = buildSubscriptionOrderId({
      planKey: "starter",
      billingCycle: "annual",
      orgId,
      uniqueId: "abcd",
    });
    expect(orderId).toBe(`sub_starter_yr_${orgId}_abcd`);
    expect(parseSubscriptionOrderId(orderId)).toEqual({
      planKey: "starter",
      billingCycle: "annual",
      orgRef: orgId,
    });
  });

  it("matches org by suffix for legacy receipts", () => {
    expect(
      orderBelongsToOrg("gyol5279", "cmxxxxxxxxxxxxxxxxgyol5279"),
    ).toBe(true);
    expect(orderBelongsToOrg("gyol5279", "otherorg")).toBe(false);
  });
});
