import { describe, it, expect, vi, beforeEach } from "vitest";

const {
  mockRequireRole,
  mockFindUnique,
  mockUpdate,
  mockManageCashfree,
  mockWriteAudit,
} = vi.hoisted(() => ({
  mockRequireRole: vi.fn(),
  mockFindUnique: vi.fn(),
  mockUpdate: vi.fn(),
  mockManageCashfree: vi.fn(),
  mockWriteAudit: vi.fn(),
}));

vi.mock("@/lib/session", () => ({
  requireRole: mockRequireRole,
  ForbiddenError: class ForbiddenError extends Error {},
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    subscription: { findUnique: mockFindUnique, update: mockUpdate },
  },
}));

vi.mock("@/lib/payments/cashfree-subscription", () => ({
  manageCashfreeSubscription: mockManageCashfree,
}));

vi.mock("@/lib/audit", () => ({ writeAudit: mockWriteAudit }));

import { POST } from "./route";

function post(planKey: string) {
  return POST(
    new Request("http://localhost:3000/api/billing/change", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planKey }),
    }),
  );
}

beforeEach(() => {
  mockRequireRole.mockReset().mockResolvedValue({
    id: "user-1",
    role: "ADMIN",
    orgId: "org-1",
  });
  mockFindUnique.mockReset();
  mockUpdate.mockReset().mockResolvedValue({});
  mockManageCashfree.mockReset();
  mockWriteAudit.mockReset();
});

describe("POST /api/billing/change (API-01)", () => {
  it("rejects scheduling a downgrade during an active trial", async () => {
    // Org is trialing professional (start-trial) and tries to "downgrade" to
    // starter. The old code wrote pendingPlanKey=starter with no mandate, so
    // trial end silently activated a paid plan — a permanent free Starter.
    const trialEndsAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    mockFindUnique.mockResolvedValue({
      id: "sub-1",
      orgId: "org-1",
      planKey: "professional",
      status: "trialing",
      billingCycle: "monthly",
      trialEndsAt,
      currentPeriodEnd: trialEndsAt,
      cashfreeSubscriptionId: null,
      provider: "cashfree",
      pendingPlanKey: null,
      plan: { key: "professional" },
    });

    const res = await post("starter");

    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toMatch(/trial/i);
    // No DB mutation: the poison must not be written.
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockManageCashfree).not.toHaveBeenCalled();
  });

  it("still schedules a downgrade at period end for a paid mandate org", async () => {
    // Non-trial, cashfree mandate: downgrade stays a scheduled change.
    mockFindUnique.mockResolvedValue({
      id: "sub-1",
      orgId: "org-1",
      planKey: "enterprise",
      status: "active",
      billingCycle: "annual",
      trialEndsAt: null,
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      cashfreeSubscriptionId: "sub_enterprise_yr_0001aabb_zzz",
      provider: "cashfree",
      pendingPlanKey: null,
      plan: { key: "enterprise" },
    });

    const res = await post("starter");

    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ pendingPlanKey: "starter" }),
      }),
    );
  });
});
