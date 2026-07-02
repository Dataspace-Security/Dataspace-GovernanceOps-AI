import { describe, it, expect } from "vitest";
import { isEntitlementActive } from "./entitlements";

describe("isEntitlementActive", () => {
  const now = new Date(Date.UTC(2026, 5, 10));

  it("is active for an active entitlement with no expiry", () => {
    expect(
      isEntitlementActive({ status: "active", expiresAt: null }, now),
    ).toBe(true);
  });

  it("treats trialing as active (until expiry)", () => {
    expect(
      isEntitlementActive(
        { status: "trialing", expiresAt: new Date(Date.UTC(2026, 5, 24)) },
        now,
      ),
    ).toBe(true);
  });

  it("is inactive once expired", () => {
    expect(
      isEntitlementActive(
        { status: "active", expiresAt: new Date(Date.UTC(2026, 5, 1)) },
        now,
      ),
    ).toBe(false);
  });

  it("is inactive for cancelled / expired statuses", () => {
    expect(
      isEntitlementActive({ status: "cancelled", expiresAt: null }, now),
    ).toBe(false);
    expect(
      isEntitlementActive({ status: "expired", expiresAt: null }, now),
    ).toBe(false);
  });

  it("treats the exact expiry instant as no-longer-active", () => {
    const at = new Date(Date.UTC(2026, 5, 10));
    expect(isEntitlementActive({ status: "active", expiresAt: at }, now)).toBe(
      false,
    );
  });
});
