import { describe, it, expect, vi } from "vitest";
import crypto from "node:crypto";
import { createCashfreeAdapter } from "./cashfree";

const APP_ID = "TEST10952917fdcaf25ae5daf81a392e71925901";
const SECRET_KEY = "cfsk_ma_test_aa1f526df1efe3d1f2014a8abe433fdd_7067009a";

describe("createCashfreeAdapter", () => {
  it("returns an adapter with correct metadata", () => {
    const adapter = createCashfreeAdapter();
    expect(adapter.label).toBe("Cashfree");
    expect(adapter.webhookSignatureHeader).toBe("x-webhook-signature");
    expect(adapter.checkoutScriptUrl).toBe(
      "https://sdk.cashfree.com/js/v3/cashfree.js",
    );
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

  it("creates an order via the Cashfree PG Orders API", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const mockResponse = {
      cf_order_id: "cf_123",
      order_id: "sub_starter_monthly_123456",
      order_amount: 500.0,
      order_currency: "INR",
      order_status: "ACTIVE",
      payment_session_id: "session_abc123",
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

    expect(result.orderId).toBe("sub_starter_monthly_123456");
    expect(result.amount).toBe(50000);
    expect(result.currency).toBe("INR");
    expect(result.providerKey).toBe("cashfree");
    expect(result.checkoutData.paymentSessionId).toBe("session_abc123");
    expect(result.checkoutData.orderToken).toBe("sub_starter_monthly_123456");

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe("https://sandbox.cashfree.com/pg/orders");
    expect(options.method).toBe("POST");
    expect(options.headers["x-api-version"]).toBe("2023-08-01");
    expect(options.headers["X-Client-Id"]).toBe(APP_ID);
    expect(options.headers["X-Client-Secret"]).toBe(SECRET_KEY);

    const body = JSON.parse(options.body);
    expect(body.order_id).toBe("sub_starter_monthly_123456");
    expect(body.order_amount).toBe(500.0);
    expect(body.order_currency).toBe("INR");
    expect(body.customer_details.customer_id).toBe("org_1");
    expect(body.customer_details.customer_name).toBe("Test Org");
    expect(body.order_meta.payment_methods).toBe("cc,dc,upi,nb,app");
    expect(body.order_expiry_time).toBeTruthy();

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("throws when customer phone is missing and no fallback is set", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const adapter = createCashfreeAdapter();
    await expect(
      adapter.createOrder({ amount: 50000, receipt: "test_receipt" }),
    ).rejects.toThrow(/Customer phone is required/);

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
    ).rejects.toThrow(/Cashfree order creation failed/);

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("verifies a correct webhook signature", async () => {
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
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
    const data = `${timestamp}.${payload}`;
    const expected = crypto
      .createHmac("sha256", SECRET_KEY)
      .update(data)
      .digest("base64");

    expect(adapter.verifyWebhookSignature(payload, expected)).toBe(true);

    vi.unstubAllEnvs();
  });

  it("rejects an incorrect webhook signature", async () => {
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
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
    vi.stubEnv("CASHFREE_SECRET_KEY", "");
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const adapter = createCashfreeAdapter();
    expect(adapter.verifyWebhookSignature("{}", "anysig")).toBe(false);

    vi.unstubAllEnvs();
  });

  it("builds checkout config with order data", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const adapter = createCashfreeAdapter();
    const config = adapter.buildCheckoutConfig(
      {
        orderId: "order_abc",
        amount: 50000,
        currency: "INR",
        providerKey: "cashfree",
        checkoutData: {
          paymentSessionId: "session_123",
          orderToken: "order_abc",
        },
      },
      { name: "Test", description: "Test desc" },
    );

    expect(config.orderToken).toBe("order_abc");
    expect(config.paymentSessionId).toBe("session_123");
    expect(config.linkUrl).toBeUndefined();

    vi.unstubAllEnvs();
  });

  it("includes return URL with order_meta during order creation", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          cf_order_id: "cf_link",
          order_id: "fwk_sebi_purchase_999",
          order_amount: 100.0,
          order_currency: "INR",
          order_status: "ACTIVE",
          payment_session_id: "session_xyz",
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
    expect(body.order_meta.return_url).toBe(
      "http://localhost:3000/billing?cf_status=success&order_id=fwk_sebi_purchase_999",
    );
    expect(body.order_meta.notify_url).toBe(
      "http://localhost:3000/api/payments/webhook/cashfree",
    );

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("uses an explicit CASHFREE_WEBHOOK_URL when configured", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.stubEnv(
      "CASHFREE_WEBHOOK_URL",
      "https://governanceops.dataspacesecurity.com/api/payments/webhook/cashfree",
    );
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          cf_order_id: "cf_link",
          order_id: "sub_starter_monthly_999",
          order_amount: 100.0,
          order_currency: "INR",
          order_status: "ACTIVE",
          payment_session_id: "session_xyz",
        }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const adapter = createCashfreeAdapter();
    await adapter.createOrder({
      amount: 10000,
      receipt: "sub_starter_monthly_999",
      customer: { phone: "9876543210" },
    });

    const [, options] = mockFetch.mock.calls[0];
    const body = JSON.parse(options.body);
    expect(body.order_meta.notify_url).toBe(
      "https://governanceops.dataspacesecurity.com/api/payments/webhook/cashfree",
    );

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("ignores a blank CASHFREE_BASE_URL and falls back to the default API base", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.stubEnv("CASHFREE_BASE_URL", "");
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          cf_order_id: "cf_link",
          order_id: "sub_starter_monthly_999",
          order_amount: 100.0,
          order_currency: "INR",
          order_status: "ACTIVE",
          payment_session_id: "session_xyz",
        }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const adapter = createCashfreeAdapter();
    await adapter.createOrder({
      amount: 10000,
      receipt: "sub_starter_monthly_999",
      customer: { phone: "9876543210" },
    });

    const [url] = mockFetch.mock.calls[0];
    expect(url).toBe("https://sandbox.cashfree.com/pg/orders");

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("normalizes a CASHFREE_BASE_URL that already includes /pg", async () => {
    vi.stubEnv("CASHFREE_APP_ID", APP_ID);
    vi.stubEnv("CASHFREE_SECRET_KEY", SECRET_KEY);
    vi.stubEnv("CASHFREE_BASE_URL", "https://api.cashfree.com/pg");
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          cf_order_id: "cf_link",
          order_id: "sub_starter_monthly_999",
          order_amount: 100.0,
          order_currency: "INR",
          order_status: "ACTIVE",
          payment_session_id: "session_xyz",
        }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const adapter = createCashfreeAdapter();
    await adapter.createOrder({
      amount: 10000,
      receipt: "sub_starter_monthly_999",
      customer: { phone: "9876543210" },
    });

    const [url] = mockFetch.mock.calls[0];
    expect(url).toBe("https://api.cashfree.com/pg/orders");

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("detects sandbox mode with cfsk_test_ prefix (standard Cashfree test key)", async () => {
    vi.stubEnv("CASHFREE_APP_ID", "TEST10952917fdcaf25ae5daf81a392e71925901");
    vi.stubEnv(
      "CASHFREE_SECRET_KEY",
      "cfsk_test_aa1f526df1efe3d1f2014a8abe433fdd_7067009a",
    );
    vi.resetModules();
    const { createCashfreeAdapter } = await import("./cashfree");

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          cf_order_id: "cf_link",
          order_id: "sub_starter_monthly_999",
          order_amount: 100.0,
          order_currency: "INR",
          order_status: "ACTIVE",
          payment_session_id: "session_xyz",
        }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const adapter = createCashfreeAdapter();
    await adapter.createOrder({
      amount: 10000,
      receipt: "sub_starter_monthly_999",
      customer: { phone: "9876543210" },
    });

    const [url] = mockFetch.mock.calls[0];
    expect(url).toBe("https://sandbox.cashfree.com/pg/orders");

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
});
