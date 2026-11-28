import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock prisma BEFORE importing entitlements.
vi.mock("@/lib/prisma", () => {
  const mockFindUnique = vi.fn();
  const mockUpsert = vi.fn();
  return {
    prisma: {
      frameworkEntitlement: {
        findUnique: mockFindUnique,
        upsert: mockUpsert,
      },
    },
  };
});

import { isEntitlementActive, grantFrameworkEntitlement } from "./entitlements";
import { prisma } from "@/lib/prisma";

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

// ── API-09: trial never replaces a paid entitlement ──────────────────────────

describe("grantFrameworkEntitlement (API-09)", () => {
  beforeEach(() => {
    vi.mocked(prisma.frameworkEntitlement.findUnique).mockReset();
    vi.mocked(prisma.frameworkEntitlement.upsert).mockReset();
  });

  it("preserves an active entitlement when a trial is requested", async () => {
    vi.mocked(prisma.frameworkEntitlement.findUnique).mockResolvedValue({
      status: "active",
      expiresAt: new Date("2099-01-01"),
    } as never);

    await grantFrameworkEntitlement(
      "org-1",
      "sebi_cscrf",
      "trial",
      new Date("2027-06-01"),
      "trialing",
    );

    expect(prisma.frameworkEntitlement.upsert).not.toHaveBeenCalled();
  });

  it("preserves a trialing entitlement when a trial is requested", async () => {
    vi.mocked(prisma.frameworkEntitlement.findUnique).mockResolvedValue({
      status: "trialing",
      expiresAt: new Date("2027-06-01"),
    } as never);

    await grantFrameworkEntitlement(
      "org-1",
      "sebi_cscrf",
      "trial",
      new Date("2027-06-01"),
      "trialing",
    );

    expect(prisma.frameworkEntitlement.upsert).not.toHaveBeenCalled();
  });

  it("creates a trial when no prior entitlement exists", async () => {
    vi.mocked(prisma.frameworkEntitlement.findUnique).mockResolvedValue(null);

    await grantFrameworkEntitlement(
      "org-1",
      "sebi_cscrf",
      "trial",
      new Date("2027-06-01"),
      "trialing",
    );

    expect(prisma.frameworkEntitlement.upsert).toHaveBeenCalledOnce();
  });

  it("creates a trial when the prior entitlement is expired", async () => {
    vi.mocked(prisma.frameworkEntitlement.findUnique).mockResolvedValue({
      status: "expired",
      expiresAt: new Date("2026-01-01"),
    } as never);

    await grantFrameworkEntitlement(
      "org-1",
      "sebi_cscrf",
      "trial",
      new Date("2027-06-01"),
      "trialing",
    );

    expect(prisma.frameworkEntitlement.upsert).toHaveBeenCalledOnce();
  });
});
