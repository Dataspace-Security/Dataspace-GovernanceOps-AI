/**
 * Startup validation — runs once when the app boots.
 * Fails fast if critical environment variables are missing in production.
 *
 * Uses the common env helpers (lib/env.ts) for consistent loading and
 * value parsing across dev/staging/production.
 */

import { currentEnv, loadEnvFiles, getEnvBool } from "@/lib/env";

// Load .env / .env.<NODE_ENV> / .env.local before checking anything.
loadEnvFiles();

const REQUIRED_IN_PROD = [
  "AUTH_SECRET",
  "APP_ENCRYPTION_KEY",
  "DATABASE_URL",
  "AUTH_URL",
  "NEXT_PUBLIC_APP_URL",
] as const;

const WARN_IN_PROD = [
  "OPENAI_API_KEY",

  "RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
  "CASHFREE_APP_ID",
  "CASHFREE_SECRET_KEY",
  "CASHFREE_WEBHOOK_SECRET",
  "PHONEPE_CLIENT_ID",
  "PHONEPE_CLIENT_SECRET",
  "PHONEPE_WEBHOOK_SECRET",
  "PAYMENT_PROVIDER",
] as const;

// Detect placeholder / example values that look real but aren't.
const PLACEHOLDER_PATTERNS = [
  /^your[-_]/i,
  /^example\./i,
  /^changeme/i,
  /^replace[-_]?me/i,
  /^localhost[:/]3000$/,
];

function looksPlaceholder(value: string): boolean {
  return PLACEHOLDER_PATTERNS.some((p) => p.test(value));
}

export function validateEnv(): void {
  if (currentEnv() !== "production") {
    // Even in dev, fail loudly on obviously wrong secrets.
    if (getEnvBool("STRICT_ENV", false)) {
      checkAll("development (strict)");
    }
    return;
  }

  checkAll("production");
}

function checkAll(envLabel: string): void {
  const missing: string[] = [];
  const placeholder: string[] = [];

  for (const key of REQUIRED_IN_PROD) {
    const value = process.env[key];
    if (!value) {
      missing.push(key);
    } else if (looksPlaceholder(value)) {
      placeholder.push(`${key} (looks like a placeholder)`);
    }
  }

  const errors: string[] = [];
  if (missing.length > 0) {
    errors.push(
      `Missing required env vars in ${envLabel}: ${missing.join(", ")}`,
    );
  }
  if (placeholder.length > 0) {
    errors.push(
      `Placeholder values detected in ${envLabel}: ${placeholder.join("; ")}`,
    );
  }

  if (errors.length > 0) {
    throw new Error(errors.join("\n"));
  }

  for (const key of WARN_IN_PROD) {
    if (!process.env[key]) {
      console.warn(`[STARTUP_WARN] Optional env var not set: ${key}`);
    }
  }

  // Safe: envSummary() masks secrets.

  console.log("[STARTUP] Environment validation passed");
}
