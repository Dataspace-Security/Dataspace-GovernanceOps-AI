import { describe, it, expect, vi } from "vitest";
import crypto from "node:crypto";
import { createCashfreeAdapter } from "./cashfree";

const APP_ID = "TEST10952917fdcaf25ae5daf81a392e71925901";
const SECRET_KEY = "cfsk_ma_test_aa1f526df1efe3d1f2014a8abe433fdd_7067009a";
const WEBHOOK_SECRET = "cfsk_wm_test_phonepe_test_webhook_secret";

describe("createCashfreeAdapter", () => {
  it("returns an adapter with correct metadata", () => {
    const adapter = createCashfreeAdapter();
    expect(adapter.label).toBe("Cashfree");
    expect(adapter.webhookSignatureHeader).toBe("x-cashfree-signature");
    expect(adapter.checkoutScriptUrl).toBeNull();
  });

  it("throws when CASHFREE_APP_ID or SECRET_KEY is missing", async () => {
    vi.stubEnv("CASHFREE_APP_ID", "");
    vi.stubEnv("CASHFREE_SECRET_KEY", "");
    vi.resetModules();
    const mod = await import("./cashfree");
    const adapter = mod.createCashfreeAdapter();

    await expect(
      adapter.createOrder({ amount: 50000, receipt: "test_receipt" }),
    ).rejects.toThrow("Cashfree is not configured");

    vi.unstubAllEnvs();
  });

  it("creates a payment link via the Cashfree PG Links API", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const mockResponse = {
      link_id: "link_abc",
      link_amount: 500.0,
      link_currency: "INR",
      link_url: "https://payments-test.cashfree.com/links/Cat25qoelkfg_AAAAAACnINU",
      link_status: "ACTIVE",
    };

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockResponse),
    });
    vi.stubGlobal("fetch", mockFetch);

    const adapter = createCashfreeAdapter();
    const result = await adapter.createOrder({
      amount: 50000,
      currency: "INR",
      receipt: "sub_starter_monthly_123456",
      notes: { orgId: "org_1", planKey: "starter" },
      customer: {
        id: "org_1",
        name: "Test Org",
        email: "billing@test.com",
        phone: "+919999999999",
      },
    });

    expect(result.orderId).toBe("link_abc");
    expect(result.amount).toBe;
    expect(result.currency).toBe("INR");
    expect(result.providerKey).toBe("cashfree");
    expect(result.checkoutData.linkUrl).toBe(
      "https://payments-test.cashfree.com/links/Cat25qoelkfg_AAAAAACnINU",
    );
    expect(result.checkoutData.paymentSessionId).toBe("link_abc");
    expect(result.checkoutData.orderToken).toBe("link_abc");

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe("https://sandbox.cashfree.com/pg/links");
    expect(options.method).toBe("POST");
    expect(options.headers["x-api-version"]).toBe("2022-09-01");
    expect(options.headers["X-Client-Id"]).toBe(APP_ID);
    expect(options.headers["X-Client-Secret"]).toBe(SECRET_KEY);

    const body = JSON.parse(options.body);
    expect(body.link_id).toBe("sub_starter_monthly_123456");
    expect(body.link_amount).toBe(500.0);
    expect(body.link_currency).toBe("INR");
    expect(body.link_purpose).toBe("sub_starter_monthly_123456");
    expect(body.customer_details.customer_id).toBe("org_1");
    expect(body.customer_details.customer_name).toBe("Test Org");
    expect(body.link_meta.payment_methods).toBe("cc,dc,upi,nb,app");
    expect(body.link_expiry_time).toBeTruthy();

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("throws when customer phone is missing and no fallback is set", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.stubEnv("CASHFREE_DEFAULT_CUSTOMER_PHONE", "");
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const adapter = createCashfreeAdapter();
    await expect(
      adapter.createOrder({ amount: 50000, receipt: "test_receipt" }),
    ).rejects.toThrow(/Customer phone is required/);

    vi.unstubAllEnvs();
  });

  it("falls back to CASHFREE_DEFAULT_CUSTOMER_PHONE when customer phone is missing", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.stubEnv("CASHFREE_DEFAULT_CUSTOMER_PHONE", "9999999999");
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          link_id: "link_fallback",
          link_amount: 500,
          link_currency: "INR",
          link_url: "https://payments-test.cashfree.com/links/fallback",
          link_status: "ACTIVE",
        }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const adapter = createCashfreeAdapter();
    const result = await adapter.createOrder({
      amount: 50000,
      receipt: "test_receipt",
      // no customer.phone provided
    });

    expect(result.orderId).toBe("link_fallback");
    expect(result.checkoutData.linkUrl).toBe(
      "https://payments-test.cashfree.com/links/fallback",
    );

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("throws on HTTP error from Cashfree", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      text: () => Promise.resolve("Bad Request"),
    });
    vi.stubGlobal("fetch", mockFetch);

    const adapter = createCashfreeAdapter();
    await expect(
      adapter.createOrder({
        amount: 50000,
        receipt: "test_receipt",
        customer: { phone: "9876543210" },
      }),
    ).rejects.toThrow(/Cashfree link creation failed/);

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("verifies a correct webhook signature", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.stubEnv("CASHFREE_WEBHOOK_SECRET", WEBHOOK_SECRET);
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const adapter = createCashfreeAdapter();
    const payload = JSON.stringify({
      type: "PAYMENT_SUCCESS_WEBHOOK",
      timestamp: "2026-01-01T00:00:00Z",
      data: { order_id: "cf_order_123" },
    });

    const parsed = JSON.parse(payload);
    const timestamp = parsed.timestamp ?? "";
    const data = `${timestamp}${parsed.data}`;
    const expected = crypto
      .createHmac("sha256", WEBHOOK_SECRET)
      .update(data)
      .digest("base64");

    expect(adapter.verifyWebhookSignature(payload, expected)).toBe(true);

    vi.unstubAllEnvs();
  });

  it("rejects an incorrect webhook signature", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.stubEnv("CASHFREE_WEBHOOK_SECRET", WEBHOOK_SECRET);
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const adapter = createCashfreeAdapter();
    const payload = JSON.stringify({
      type: "PAYMENT_SUCCESS_WEBHOOK",
      data: { order_id: "cf_order_123" },
    });

    expect(adapter.verifyWebhookSignature(payload, "deadbeef")).toBe(false);

    vi.unstubAllEnvs();
  });

  it("rejects webhook signature when WEBHOOK_SECRET is empty", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.stubEnv("CASHFREE_WEBHOOK_SECRET", "");
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const adapter = createCashfreeAdapter();
    expect(adapter.verifyWebhookSignature("{}", "anysig")).toBe(false);

    vi.unstubAllEnvs();
  });

  it("builds checkout config with linkUrl and order token", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const adapter = createCashfreeAdapter();
    const config = adapter.buildCheckoutConfig(
      {
        orderId: "link_abc",
        amount: 50000,
        currency: "INR",
        providerKey: "cashfree",
        checkoutData: {
          linkUrl: "https://payments-test.cashfree.com/links/Cat25qoelkfg",
          paymentSessionId: "link_abc",
          orderToken: "link_abc",
        },
      },
      { name: "Test", description: "Test desc" },
    );

    expect(config.orderToken).toBe("link_abc");
    expect(config.paymentSessionId).toBe("link_abc");
    expect(config.linkUrl).toBe(
      "https://payments-test.cashfree.com/links/Cat25qoelkfg",
    );

    vi.unstubAllEnvs();
  });

  it("includes return URL with link meta during link creation", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.stubEnv("CASHFREE_WEBHOOK_SECRET", WEBHOOK_SECRET);
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          link_id: "cf_link",
          link_amount: 100.0,
          link_currency: "INR",
          link_url: "https://payments-test.cashfree.com/links/abc",
          link_status: "ACTIVE",
        }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const adapter = createCashfreeAdapter();
    await adapter.createOrder({
      amount: 10000,
      receipt: "fwk_sebi_purchase_999",
      customer: { phone: "9876543210" },
    });

    const [, options] = mockFetch.mock.calls[0];
    const body = JSON.parse(options.body);
    expect(body.link_meta.return_url).toBe(
      "http://localhost:3000/billing?cf_status=success",
    );
    expect(body.link_meta.notify_url).toBe(
      "http://localhost:3000/api/payments/webhook/cashfree",
    );

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
});
