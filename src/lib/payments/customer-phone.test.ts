import { describe, it, expect } from "vitest";
import { normalizeCustomerPhone } from "./customer-phone";

describe("normalizeCustomerPhone", () => {
  it("normalizes common Indian formats to 10 digits", () => {
    expect(normalizeCustomerPhone("+919876543210")).toBe("9876543210");
    expect(normalizeCustomerPhone("9876543210")).toBe("9876543210");
    expect(normalizeCustomerPhone("09876543210")).toBe("9876543210");
    expect(normalizeCustomerPhone("+91 98765 43210")).toBe("9876543210");
  });

  it("returns null for empty or invalid values", () => {
    expect(normalizeCustomerPhone("")).toBeNull();
    expect(normalizeCustomerPhone("12345")).toBeNull();
    expect(normalizeCustomerPhone(undefined)).toBeNull();
  });
});
