import { describe, it, expect } from "vitest";
import { parseReceipt, rupeesToPaise } from "./receipt";

describe("parseReceipt", () => {
  it("parses framework receipts whose keys contain underscores", () => {
    expect(parseReceipt("fwk_sebi_cscrf_buy_2hh60m0x_k9z1")).toEqual({
      kind: "framework",
      frameworkKey: "sebi_cscrf",
      mode: "buy",
      orgRef: "2hh60m0x",
    });
    expect(parseReceipt("fwk_iso_27001_trial_2hh60m0x_k9z1")).toMatchObject({
      frameworkKey: "iso_27001",
      mode: "trial",
    });
    expect(parseReceipt("fwk_dpdp_buy_2hh60m0x_k9z1")).toMatchObject({
      frameworkKey: "dpdp",
    });
  });

  it("parses legacy subscription order receipts", () => {
    expect(
      parseReceipt("sub_professional_mo_cmunja44s0000i89s2hh60m0x_k9z1"),
    ).toEqual({
      kind: "subscription",
      planKey: "professional",
      billingCycle: "monthly",
      orgRef: "cmunja44s0000i89s2hh60m0x",
    });
  });

  it("rejects malformed receipts", () => {
    expect(parseReceipt("fwk_sebi_cscrf_steal_2hh60m0x_k9z1")).toBeNull();
    expect(parseReceipt("fwk_sebi")).toBeNull();
    expect(parseReceipt("order_123")).toBeNull();
  });
});

describe("rupeesToPaise", () => {
  it("converts Cashfree rupee amounts to paise", () => {
    expect(rupeesToPaise(7499)).toBe(749900);
    expect(rupeesToPaise("14999.00")).toBe(1499900);
    expect(rupeesToPaise(0.5)).toBe(50);
    expect(rupeesToPaise(undefined)).toBe(0);
    expect(rupeesToPaise("abc")).toBe(0);
  });
});
