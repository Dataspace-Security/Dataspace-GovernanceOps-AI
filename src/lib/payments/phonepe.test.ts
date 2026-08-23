import { describe, it, expect, vi } from "vitest";
import crypto from "node:crypto";
import { createPhonePeAdapter } from "./phonepe";

const CLIENT_ID = "M22FXZDPITM0J_2607031559";
const CLIENT_SECRET = "YjM1Y2MyYTMtY2IyMy00YWEzLWFkMDAtN2M0OWViMjBkYjIw";
const WEBHOOK_SECRET = "phonepe_test_webhook_secret";

describe("createPhonePeAdapter", () => {
  it("returns an adapter with correct metadata", async () => {
    vi.stubEnv("PHONEPE_CLIENT_ID", CLIENT_ID);
    vi.stubEnv("PHONEPE_CLIENT_SECRET", CLIENT_SECRET);
    vi.resetModules();
    const { createPhonePeAdapter } = await import("./phonepe");

    const adapter = createPhonePeAdapter();
    expect(adapter.label).toBe("PhonePe");
    expect(adapter.webhookSignatureHeader).toBe("X-VERIFY");
    expect(adapter.checkoutScriptUrl).toBeNull();

    vi.unstubAllEnvs();
  });

  it("throws when PHONEPE_CLIENT_ID or CLIENT_SECRET is missing", async () => {
    vi.stubEnv("PHONEPE_CLIENT_ID", "");
    vi.stubEnv("PHONEPE_CLIENT_SECRET", "");
    vi.resetModules();
    const { createPhonePeAdapter } = await import("./phonepe");

    const adapter = createPhonePeAdapter();
    await expect(
      adapter.createOrder({ amount: 50000, receipt: "test_receipt" }),
    ).rejects.toThrow("PhonePe is not configured");

    vi.unstubAllEnvs();
  });

  it("creates an order via the PhonePe API", async () => {
    vi.stubEnv("PHONEPE_CLIENT_ID", CLIENT_ID);
    vi.stubEnv("PHONEPE_CLIENT_SECRET", CLIENT_SECRET);
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
    vi.resetModules();
    const { createPhonePeAdapter } = await import("./phonepe");

    const base64Payload = Buffer.from(
      JSON.stringify({
        merchantId: CLIENT_ID,
        merchantTransactionId: "sub_starter_monthly_123456",
        merchantUserId: "org_1",
        amount: 50000,
        redirectUrl: "http://localhost:3000/billing?pp_status=success",
        redirectMode: "POST",
        callbackUrl: "http://localhost:3000/api/payments/webhook/phonepe",
        paymentInstrument: { type: "PAY_PAGE" },
      }),
    ).toString("base64");

    const mockOrderResponse = {
      status: "COMPLETED",
      code: "SUCCESS",
      data: {
        merchantId: CLIENT_ID,
        merchantTransactionId: "sub_starter_monthly_123456",
        transactionId: "txn_abc123",
        amount: 50000,
        state: "COMPLETED",
        redirectUrl: "https://preprod.phonepe.com/checkout/abc",
      },
    };

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockOrderResponse),
    });
    vi.stubGlobal("fetch", mockFetch);

    const adapter = createPhonePeAdapter();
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
    expect(result.amount).toBe;
    expect(result.currency).toBe("INR");
    expect(result.providerKey).toBe("phonepe");
    expect(result.checkoutData.redirectUrl).toBe(
      "https://preprod.phonepe.com/checkout/abc",
    );
    expect(result.checkoutData.transactionId).toBe("txn_abc123");

    // 1 fetch call (V2: no OAuth needed)
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe(
      "https://api-preprod.phonepe.com/apis/hermes/v2/order/create",
    );
    expect(options.method).toBe("POST");
    expect(options.headers["Content-Type"]).toBe("application/json");
    expect(options.headers["X-CLIENT-ID"]).toBe(CLIENT_ID);
    expect(options.headers["X-VERIFY"]).toMatch(/###/);

    const body = JSON.parse(options.body);
    expect(body.request).toBe(
      Buffer.from(
        JSON.stringify({
          merchantId: CLIENT_ID,
          merchantTransactionId: "sub_starter_monthly_123456",
          merchantUserId: "org_1",
          amount: 50000,
          redirectUrl: "http://localhost:3000/billing?pp_status=success",
          redirectMode: "POST",
          callbackUrl: "http://localhost:3000/api/payments/webhook/phonepe",
          paymentInstrument: { type: "PAY_PAGE" },
        }),
      ).toString("base64"),
    );

    const decodedPayload = JSON.parse(
      Buffer.from(body.request, "base64").toString("utf-8"),
    );
    expect(decodedPayload.merchantTransactionId).toBe("sub_starter_monthly_123456");
    expect(decodedPayload.merchantUserId).toBe("org_1");
    expect(decodedPayload.amount).toBe;
    expect(decodedPayload.paymentInstrument.type).toBe("PAY_PAGE");

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("throws on failed PhonePe order creation", async () => {
    vi.stubEnv("PHONEPE_CLIENT_ID", CLIENT_ID);
    vi.stubEnv("PHONEPE_CLIENT_SECRET", CLIENT_SECRET);
    vi.resetModules();
    const { createPhonePeAdapter } = await import("./phonepe");

    const mockOrderResponse = {
      status: "FAILED",
      code: "INTERNAL_SERVER_ERROR",
      message: "Something went wrong",
    };

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockOrderResponse),
    });
    vi.stubGlobal("fetch", mockFetch);

    const adapter = createPhonePeAdapter();
    await expect(
      adapter.createOrder({ amount: 50000, receipt: "test_receipt" }),
    ).rejects.toThrow(/PhonePe order creation error/);

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("throws on HTTP error from PhonePe", async () => {
    vi.stubEnv("PHONEPE_CLIENT_ID", CLIENT_ID);
    vi.stubEnv("PHONEPE_CLIENT_SECRET", CLIENT_SECRET);
    vi.resetModules();
    const { createPhonePeAdapter } = await import("./phonepe");

    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      text: () => Promise.resolve("Internal Server Error"),
    });
    vi.stubGlobal("fetch", mockFetch);

    const adapter = createPhonePeAdapter();
    await expect(
      adapter.createOrder({ amount: 50000, receipt: "test_receipt" }),
    ).rejects.toThrow(/PhonePe order creation failed/);

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("verifies a correct webhook signature", async () => {
    vi.stubEnv("PHONEPE_CLIENT_ID", CLIENT_ID);
    vi.stubEnv("PHONEPE_CLIENT_SECRET", CLIENT_SECRET);
    vi.stubEnv("PHONEPE_WEBHOOK_SECRET", WEBHOOK_SECRET);
    vi.resetModules();
    const { createPhonePeAdapter } = await import("./phonepe");

    const adapter = createPhonePeAdapter();

    const innerResponse = JSON.stringify({
      status: "COMPLETED",
      data: { transactionId: "txn_123" },
    });

    const envelope = {
      response: Buffer.from(innerResponse).toString("base64"),
    };

    const responseStr = JSON.stringify(envelope.response);
    const expected = crypto
      .createHmac("sha256", WEBHOOK_SECRET)
      .update(responseStr)
      .digest("hex") + "###" + WEBHOOK_SECRET;

    expect(adapter.verifyWebhookSignature(JSON.stringify(envelope), expected)).toBe(
      true,
    );

    vi.unstubAllEnvs();
  });

  it("rejects an incorrect webhook signature", async () => {
    vi.stubEnv("PHONEPE_CLIENT_ID", CLIENT_ID);
    vi.stubEnv("PHONEPE_CLIENT_SECRET", CLIENT_SECRET);
    vi.stubEnv("PHONEPE_WEBHOOK_SECRET", WEBHOOK_SECRET);
    vi.resetModules();
    const { createPhonePeAdapter } = await import("./phonepe");

    const adapter = createPhonePeAdapter();
    const payload = JSON.stringify({
      response: Buffer.from("{}").toString("base64"),
    });

    expect(adapter.verifyWebhookSignature(payload, "invalid_sig")).toBe(false);

    vi.unstubAllEnvs();
  });

  it("rejects webhook signature when WEBHOOK_SECRET is empty", async () => {
    vi.stubEnv("PHONEPE_CLIENT_ID", CLIENT_ID);
    vi.stubEnv("PHONEPE_CLIENT_SECRET", CLIENT_SECRET);
    vi.stubEnv("PHONEPE_WEBHOOK_SECRET", "");
    vi.resetModules();
    const { createPhonePeAdapter } = await import("./phonepe");

    const adapter = createPhonePeAdapter();
    expect(adapter.verifyWebhookSignature("{}", "anysig")).toBe(false);

    vi.unstubAllEnvs();
  });

  it("builds checkout config with redirect URL", async () => {
    vi.stubEnv("PHONEPE_CLIENT_ID", CLIENT_ID);
    vi.stubEnv("PHONEPE_CLIENT_SECRET", CLIENT_SECRET);
    vi.resetModules();
    const { createPhonePeAdapter } = await import("./phonepe");

    const adapter = createPhonePeAdapter();
    const config = adapter.buildCheckoutConfig(
      {
        orderId: "txn_123",
        amount: 50000,
        currency: "INR",
        providerKey: "phonepe",
        checkoutData: {
          redirectUrl: "https://preprod.phonepe.com/checkout/abc",
          transactionId: "txn_123",
        },
      },
      { name: "Test", description: "Test desc" },
    );

    expect(config.redirectUrl).toBe("https://preprod.phonepe.com/checkout/abc");

    vi.unstubAllEnvs();
  });
});
