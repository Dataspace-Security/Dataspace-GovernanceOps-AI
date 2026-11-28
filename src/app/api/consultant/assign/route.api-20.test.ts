/**
 * API-20: consultant license race-condition regression tests.
 *
 * The fix moves seat consumption from a two-step check-then-increment
 * (canAssign + update) to a single atomic updateMany with a WHERE clause
 * (seatsUsed < seatsTotal).
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/consultant/assign/route";

const mocks = vi.hoisted(() => ({
  mockRequireUser: vi.fn(),
  mockEngagementFindUnique: vi.fn(),
  mockLicenseFindUnique: vi.fn(),
  mockEntitlementFindUnique: vi.fn(),
  mockEntitlementUpsert: vi.fn(),
  mockLicenseUpdateMany: vi.fn(),
  mockWriteAudit: vi.fn(),
  mockIsEntitlementActive: vi.fn(),
  mockIsSuper: vi.fn(),
}));

vi.mock("@/lib/session", () => ({
  requireUser: mocks.mockRequireUser,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    clientEngagement: { findUnique: mocks.mockEngagementFindUnique },
    consultantLicense: {
      findUnique: mocks.mockLicenseFindUnique,
      updateMany: mocks.mockLicenseUpdateMany,
    },
    frameworkEntitlement: {
      findUnique: mocks.mockEntitlementFindUnique,
      upsert: mocks.mockEntitlementUpsert,
    },
  },
}));

vi.mock("@/lib/audit", () => ({ writeAudit: mocks.mockWriteAudit }));
vi.mock("@/lib/consultant-license", () => ({ canAssign: vi.fn() }));
vi.mock("@/lib/entitlements", () => ({
  isEntitlementActive: mocks.mockIsEntitlementActive,
}));
vi.mock("@/lib/admin", () => ({ isSuper: mocks.mockIsSuper }));

const baseUser = {
  id: "consultant-1",
  orgId: "org-consultant",
  role: "CONSULTANT",
  email: "c@test.com",
};

const baseLicense = {
  id: "lic-1",
  consultantUserId: "consultant-1",
  frameworkKey: "dpdp",
  seatsTotal: 2,
  seatsUsed: 0,
};

describe("API-20 consultant assign", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.mockRequireUser.mockResolvedValue(baseUser);
    mocks.mockEngagementFindUnique.mockResolvedValue({ status: "active" });
    mocks.mockEntitlementUpsert.mockResolvedValue({});
    mocks.mockWriteAudit.mockResolvedValue(undefined);
    mocks.mockIsEntitlementActive.mockReturnValue(true);
    mocks.mockIsSuper.mockReturnValue(false);
  });

  function post(consultantUserId: string, clientOrgId: string, frameworkKey: string) {
    return POST(
      new Request("http://localhost/api/consultant/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consultantUserId, clientOrgId, frameworkKey }),
      }),
    );
  }

  it("rejects assigning when client already has a non-consultant entitlement", async () => {
    mocks.mockLicenseFindUnique.mockResolvedValue(baseLicense);
    mocks.mockEntitlementFindUnique.mockResolvedValue({
      id: "fe-1",
      source: "purchase",
      status: "active",
    });
    mocks.mockLicenseUpdateMany.mockResolvedValue({ count: 0 });

    const res = await post("consultant-1", "client-1", "dpdp");

    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error).toMatch(/already has/i);
    expect(mocks.mockLicenseUpdateMany).not.toHaveBeenCalled();
  });

  it("rejects assigning when all seats are used (atomic check)", async () => {
    mocks.mockLicenseFindUnique.mockResolvedValue({
      ...baseLicense,
      seatsUsed: 2,
    });
    mocks.mockEntitlementFindUnique.mockResolvedValue(null);
    mocks.mockLicenseUpdateMany.mockResolvedValue({ count: 0 });

    const res = await post("consultant-1", "client-1", "dpdp");

    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error).toMatch(/No seats/i);
  });

  it("consumes a seat atomically on successful assign", async () => {
    mocks.mockLicenseFindUnique.mockResolvedValue({
      ...baseLicense,
      seatsUsed: 0,
    });
    mocks.mockEntitlementFindUnique.mockResolvedValue(null);
    mocks.mockLicenseUpdateMany.mockResolvedValue({ count: 1 });

    const res = await post("consultant-1", "client-1", "dpdp");

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);

    expect(mocks.mockLicenseUpdateMany).toHaveBeenCalledTimes(1);
    const updateCall = mocks.mockLicenseUpdateMany.mock.calls[0];
    expect(updateCall[0]).toMatchObject({
      where: { id: "lic-1", seatsUsed: { lt: 2 } },
    });
  });
});
