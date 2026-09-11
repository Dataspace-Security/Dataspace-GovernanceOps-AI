import { describe, expect, it } from "vitest";
import { POST } from "./route";

describe("Cashfree subscription return route", () => {
  it("converts Cashfree's POST authorization result to the billing page", async () => {
    const form = new FormData();
    form.set("cf_subscriptionId", "sub_test_123");
    form.set("cf_status", "ACTIVE");
    form.set("cf_checkoutStatus", "SUCCESS");

    const previous = process.env.NEXT_PUBLIC_APP_URL;
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";

    const response = await POST(
      new Request(
        "https://example.trycloudflare.com/api/billing/cashfree-return",
        {
          method: "POST",
          body: form,
        },
      ),
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/en/billing?cf_status=SUBSCRIPTION&subscription_id=sub_test_123",
    );

    process.env.NEXT_PUBLIC_APP_URL = previous;
  });
});
