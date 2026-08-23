import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    // Fixed secrets so signature-verification logic is testable.
    env: {
      RAZORPAY_KEY_SECRET: "test_secret",
      RAZORPAY_WEBHOOK_SECRET: "test_webhook_secret",
      CASHFREE_SECRET_KEY: "test_cashfree_secret_key",
      CASHFREE_WEBHOOK_SECRET: "test_cashfree_webhook_secret",
      PHONEPE_CLIENT_SECRET: "test_phonepe_secret",
      PHONEPE_WEBHOOK_SECRET: "test_phonepe_webhook_secret",
    },
  },
});
