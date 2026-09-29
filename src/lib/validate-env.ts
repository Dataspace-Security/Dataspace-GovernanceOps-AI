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

const WARN_IN_PROD = ["CASHFREE_APP_ID", "CASHFREE_SECRET_KEY"] as const;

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

function isUnresolvedReference(value: string): boolean {
  return /\$\{[A-Za-z_][A-Za-z0-9_]*\}/.test(value);
}

export function validateEnv(): void {
  // Normalize env vars that may contain unresolved Docker-style references
  // (e.g. AUTH_URL=${NEXT_PUBLIC_APP_URL} — Docker does not resolve nested vars).
  // If the referenced var exists, use its value; otherwise clear the bad value
  // so fallback logic below can populate it correctly.
  if (isUnresolvedReference(process.env.AUTH_URL ?? "")) {
    const resolved =
      process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL;
    if (resolved) {
      process.env.AUTH_URL = resolved;
    } else {
      delete process.env.AUTH_URL;
    }
  }
  if (isUnresolvedReference(process.env.CORS_ORIGIN ?? "")) {
    const resolved = process.env.NEXT_PUBLIC_APP_URL;
    if (resolved) {
      process.env.CORS_ORIGIN = resolved;
    } else {
      delete process.env.CORS_ORIGIN;
    }
  }
  // Populate sensible fallbacks from alternative environment variables if present
  if (!process.env.AUTH_URL) {
    const fallback =
      process.env.NEXTAUTH_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.COOLIFY_URL ||
      (process.env.COOLIFY_FQDN
        ? `https://${process.env.COOLIFY_FQDN}`
        : undefined);
    if (fallback) {
      process.env.AUTH_URL = fallback;
    }
  }

  if (!process.env.NEXT_PUBLIC_APP_URL) {
    const fallback =
      process.env.COOLIFY_URL ||
      (process.env.COOLIFY_FQDN
        ? `https://${process.env.COOLIFY_FQDN}`
        : undefined) ||
      process.env.AUTH_URL ||
      process.env.NEXTAUTH_URL;
    if (fallback) {
      process.env.NEXT_PUBLIC_APP_URL = fallback;
    }
  }

  // Detect Next.js build phase (e.g. `next build` / static page data collection)
  const isBuildPhase =
    process.env.NEXT_PHASE === "phase-production-build" ||
    process.env.NEXT_PHASE === "phase-export" ||
    (typeof process.env.NEXT_PHASE === "string" &&
      process.env.NEXT_PHASE.includes("build")) ||
    process.env.NEXT_EXECUTION_CONTEXT === "build";

  if (currentEnv() !== "production") {
    // Even in dev, fail loudly on obviously wrong secrets.
    if (getEnvBool("STRICT_ENV", false)) {
      checkAll("development (strict)", isBuildPhase);
    }
    return;
  }

  checkAll("production", isBuildPhase);
}

function checkAll(envLabel: string, isBuildPhase: boolean = false): void {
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

  if (!process.env.OPENAI_API_KEY && !process.env.ANTHROPIC_API_KEY) {
    console.warn(
      "[STARTUP_WARN] Optional AI provider not configured: set ANTHROPIC_API_KEY or OPENAI_API_KEY",
    );
  }

  if (errors.length > 0) {
    if (isBuildPhase) {
      console.warn(
        `[BUILD_WARN] Skipping runtime env throw during build phase:\n${errors.join("\n")}`,
      );
      return;
    }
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
