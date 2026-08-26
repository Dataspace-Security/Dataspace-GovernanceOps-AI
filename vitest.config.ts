import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Mock `server-only` so server modules can be imported from tests.
      // The real package throws at import time when it thinks the caller is
      // a client component — which Vitest's node environment incorrectly
      // detects via transitive imports.
      "server-only": fileURLToPath(
        new URL("./tests/__mocks__/server-only.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    // Fixed secrets so signature-verification logic is testable.
    env: {
      CASHFREE_SECRET_KEY: "test_cashfree_secret_key",
    },
  },
});
