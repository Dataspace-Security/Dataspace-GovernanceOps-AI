/**
 * API-16: a paid plan with a zero price for the selected cycle must not reach
 * the dev-activate fallback — that grants a paid tier for free.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/billing/subscribe/route";

const mocks = vi.hoisted(() => ({
  mockRequireRole: vi.fn(),
  mockPlanFindUnique: vi.fn(),
  mockSubFindUnique: vi.fn(),
  mockWriteAudit: vi.fn(),
  mockEntitlementUpsert: vi.fn(),
}));

vi.mock("@/lib/session", () => ({
  requireRole: mocks.mockRequireRole,
  ForbiddenError: class ForbiddenError extends Error {},
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    plan: { findUnique: mocks.mockPlanFindUnique },
    subscription: {
      findUnique: mocks.mockSubFindUnique,
      upsert: vi.fn().mockResolvedValue({
        id: "sub-1",
        orgId: "o1",
        planKey: "free",
        status: "active",
        billingCycle: "monthly",
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        trialEndsAt: null,
        pendingPlanKey: null,
        cashfreeSubscriptionId: null,
        provider: "cashfree",
      }),
      update: vi.fn().mockResolvedValue({}),
    },
    organization: { findUnique: vi.fn().mockResolvedValue({}), update: vi.fn().mockResolvedValue({}) },
    user: { findUnique: vi.fn().mockResolvedValue({}) },
    frameworkEntitlement: { upsert: vi.fn().mockResolvedValue({}) },
  },
}));

vi.mock("@/lib/audit", () => ({ writeAudit: mocks.mockWriteAudit }));
vi.mock("@/lib/payments/cashfree-subscription", () => ({
  createCashfreeSubscription: vi.fn().mockResolvedValue({
    subscriptionId: "sub_test",
    cfSubscriptionId: "cf_sub_test",
    sessionId: "sess_test",
    status: "ACTIVE",
  }),
}));

function post(planKey: string, cycle: "monthly" | "annual" = "monthly") {
  return POST(
    new Request("http://localhost:3000/api/billing/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planKey, billingCycle: cycle }),
    }),
    { params: Promise.resolve({}) } as never,
  );
}

describe("API-16 zero-price guard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NODE_ENV = "test";
    mocks.mockRequireRole.mockResolvedValue({ id: "u1", orgId: "o1", role: "ADMIN" });
    mocks.mockSubFindUnique.mockResolvedValue(null);
  });

  function makePlan(overrides: Record<string, unknown> = {}) {
    return {
      key: "starter",
      name: "Starter",
      priceMonthly: 0,
      priceAnnual: 49900,
      currency: "INR",
      seatLimit: 5,
      features: {},
      ...overrides,
    };
  }

  it("returns 422 when the selected-cycle price is 0", async () => {
    mocks.mockPlanFindUnique.mockResolvedValue(makePlan({ priceMonthly: 0 }));
    const res = await post("starter", "monthly");
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toMatch(/not available/i);
  });

  it("returns 422 for sales-led tiers (both prices 0)", async () => {
    mocks.mockPlanFindUnique.mockResolvedValue(
      makePlan({ key: "enterprise", name: "Enterprise", priceMonthly: 0, priceAnnual: 0 }),
    );
    const res = await post("enterprise", "annual");
    expect(res.status).toBe(422);
  });

  it("allows annual billing when monthly is 0 but annual is non-zero", async () => {
    mocks.mockPlanFindUnique.mockResolvedValue(makePlan({ priceMonthly: 0, priceAnnual: 49900 }));
    const res = await post("starter", "annual");
    expect(res.status).not.toBe(422);
  });

  it("allows normal paid plan with positive prices", async () => {
    mocks.mockPlanFindUnique.mockResolvedValue(
      makePlan({ key: "professional", priceMonthly: 19900, priceAnnual: 199000 }),
    );
    const res = await post("professional", "monthly");
    expect(res.status).not.toBe(422);
  });
});
