import { describe, expect, it, vi } from "vitest";

const APP_ID = "TEST10952917fdcaf25ae5daf81a392e71925901";
const SECRET_KEY = "cfsk_ma_test_aa1f526df1efe3d1f2014a8abe433fdd_7067009a";

describe("Cashfree native subscriptions", () => {
  it("creates a periodic subscription with a server return endpoint", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.example.com");
    vi.resetModules();
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          subscription_id: "sub_starter_org_123",
          cf_subscription_id: 12345,
          subscription_session_id: "subs_session_123",
          subscription_status: "INITIALIZED",
        }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const { createCashfreeSubscription } =
      await import("./cashfree-subscription");
    const result = await createCashfreeSubscription({
      orgId: "org_12345678",
      planKey: "starter",
      planName: "Starter",
      billingCycle: "monthly",
      amountPaise: 4000,
      customer: {
        name: "Acme Admin",
        email: "billing@acme.test",
        phone: "+919876543210",
      },
    });

    const [url, options] = mockFetch.mock.calls[0];
    const body = JSON.parse(options.body);
    expect(url).toBe("https://sandbox.cashfree.com/pg/subscriptions");
    expect(options.headers["x-api-version"]).toBe("2025-01-01");
    expect(options.headers["x-idempotency-key"]).toBeTruthy();
    expect(body.plan_details.plan_name).toBe("Starter monthly");
    expect(body.plan_details.plan_type).toBe("PERIODIC");
    expect(body.plan_details.plan_amount).toBe(40);
    expect(body.plan_details.plan_interval_type).toBe("MONTH");
    expect(body.authorization_details.payment_methods).toEqual([
      "upi",
      "card",
      "enach",
      "pnach",
    ]);
    expect(body.subscription_tags.autopay).toBe("true");
    expect(body.subscription_meta.return_url).toBe(
      "https://app.example.com/api/billing/cashfree-return",
    );
    expect(result).toEqual({
      subscriptionId: "sub_starter_org_123",
      cfSubscriptionId: "12345",
      sessionId: "subs_session_123",
      status: "INITIALIZED",
    });

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("rejects http return URLs required by Cashfree Autopay", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
    vi.stubEnv("CASHFREE_RETURN_BASE_URL", "");
    vi.stubEnv("CASHFREE_RETURN_URL", "");
    vi.resetModules();
    const mockFetch = vi.fn();
    vi.stubGlobal("fetch", mockFetch);
    const { createCashfreeSubscription } =
      await import("./cashfree-subscription");

    await expect(
      createCashfreeSubscription({
        orgId: "org_12345678",
        planKey: "starter",
        planName: "Starter",
        billingCycle: "monthly",
        amountPaise: 4000,
        customer: {
          email: "billing@acme.test",
          phone: "+919876543210",
        },
      }),
    ).rejects.toThrow(/HTTPS return URL/i);
    expect(mockFetch).not.toHaveBeenCalled();

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("requires a normalized customer phone before calling Cashfree", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.resetModules();
    const mockFetch = vi.fn();
    vi.stubGlobal("fetch", mockFetch);
    const { createCashfreeSubscription } =
      await import("./cashfree-subscription");

    await expect(
      createCashfreeSubscription({
        orgId: "org_12345678",
        planKey: "starter",
        planName: "Starter",
        billingCycle: "annual",
        amountPaise: 40000,
        customer: { email: "billing@acme.test", phone: "not-a-phone" },
      }),
    ).rejects.toThrow("Customer phone is required");
    expect(mockFetch).not.toHaveBeenCalled();

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
});
