import { describe, it, expect } from "vitest";
import { buildMandateId, parseMandateId } from "./mandate-id";

describe("mandate id", () => {
  it("encodes plan, cycle and org suffix within Cashfree's 50-char limit", () => {
    const id = buildMandateId({
      planKey: "professional",
      billingCycle: "annual",
      orgId: "cmunja44s0000i89s2hh60m0x",
      unique: "abc123",
    });
    expect(id).toBe("sub_professional_yr_2hh60m0x_abc123");
    expect(id.length).toBeLessThanOrEqual(50);
    expect(parseMandateId(id)).toEqual({
      planKey: "professional",
      billingCycle: "annual",
      orgSuffix: "2hh60m0x",
    });
  });

  it("parses legacy ids that did not encode the cycle", () => {
    expect(parseMandateId("sub_starter_2hh60m0x_k9z1")).toEqual({
      planKey: "starter",
      billingCycle: null,
      orgSuffix: "2hh60m0x",
    });
  });

  it("rejects ids for free/unknown plans or other formats", () => {
    expect(parseMandateId("sub_free_mo_2hh60m0x_1")).toBeNull();
    expect(parseMandateId("fwk_sebi_cscrf_buy_2hh60m0x_1")).toBeNull();
    expect(parseMandateId(null)).toBeNull();
  });
});
