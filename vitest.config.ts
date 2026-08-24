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
      CASHFREE_SECRET_KEY: "test_cashfree_secret_key",
      CASHFREE_WEBHOOK_SECRET: "test_cashfree_webhook_secret",
    },
  },
});
