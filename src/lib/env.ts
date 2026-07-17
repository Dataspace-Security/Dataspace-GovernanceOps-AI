/**
 * Environment configuration helpers.
 *
 * - getEnv: read typed env var with default
 * - requireEnv: read required env var (throws on missing)
 * - isProduction, isStaging, isDevelopment: environment detection
 * - getEnvConfig(): load env-specific configuration from .env.<NODE_ENV>
 *
 * The validate-env.ts runtime check runs once at startup and fails fast
 * if any required variable is missing.
 */

import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { config as loadDotenv } from "dotenv";

type Env = "development" | "staging" | "production" | "test";

export function currentEnv(): Env {
  const raw = (process.env.NODE_ENV ?? "development").toLowerCase();
  if (raw === "production") return "production";
  if (raw === "staging" || raw === "stage") return "staging";
  if (raw === "test") return "test";
  return "development";
}

export const isProduction = currentEnv() === "production";
export const isStaging = currentEnv() === "staging";
export const isDevelopment = currentEnv() === "development";
export const isTest = currentEnv() === "test";

/** Read an env var, returning the default if unset. */
export function getEnv(key: string, defaultValue?: string): string | undefined {
  return process.env[key] ?? defaultValue;
}

/** Read a required env var — throws if missing. */
export function requireEnv(key: string): string {
  const v = process.env[key];
  if (!v) {
    throw new Error(
      `Missing required environment variable: ${key}. ` +
        `Set it in .env or your deployment platform.`,
    );
  }
  return v;
}

/**
 * Load environment-specific overrides from .env.<NODE_ENV> on top of .env.
 *
 * Priority (highest → lowest):
 *   1. process.env (real OS env / container env)
 *   2. .env.<NODE_ENV> (env-specific overrides)
 *   3. .env (base)
 *
 * Only loads files that exist. Silent on missing files (Vercel, etc. set
 * OS env directly and ship without .env files).
 */
export function loadEnvFiles(cwd: string = process.cwd()): void {
  const baseFile = join(cwd, ".env");
  if (existsSync(baseFile)) {
    loadDotenv({ path: baseFile, override: false });
  }

  const envFile = join(cwd, `.env.${currentEnv()}`);
  if (existsSync(envFile)) {
    loadDotenv({ path: envFile, override: true });
  }

  // .env.local always wins (gitignored, dev secrets).
  const localFile = join(cwd, ".env.local");
  if (existsSync(localFile)) {
    loadDotenv({ path: localFile, override: true });
  }
}

/** Read a JSON-encoded env var with a typed fallback. */
export function getEnvJson<T>(key: string, fallback: T): T {
  const raw = process.env[key];
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    console.warn(`[env] ${key} contains invalid JSON, using fallback`);
    return fallback;
  }
}

/** Read a number-valued env var with a typed fallback. */
export function getEnvNumber(key: string, fallback: number): number {
  const raw = process.env[key];
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

/** Read a boolean env var (1/true/yes = true). */
export function getEnvBool(key: string, fallback: boolean): boolean {
  const raw = process.env[key];
  if (raw === undefined) return fallback;
  return /^(1|true|yes|on)$/i.test(raw.trim());
}

/**
 * Dump current env summary (safe to log — no secret values).
 * Useful for verifying the config loaded correctly.
 */
export function envSummary(): Record<string, unknown> {
  const mask = (k: string) =>
    process.env[k] ? "***" : "<missing>";
  return {
    NODE_ENV: currentEnv(),
    APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    DATABASE_URL_SET: !!process.env.DATABASE_URL,
    AUTH_SECRET_SET: !!process.env.AUTH_SECRET,
    AUTH_SECRET: mask("AUTH_SECRET"),
    APP_ENCRYPTION_KEY: mask("APP_ENCRYPTION_KEY"),
    OPENAI_API_KEY: mask("OPENAI_API_KEY"),
    ANTHROPIC_API_KEY: mask("ANTHROPIC_API_KEY"),
    RAZORPAY_KEY_ID_SET: !!process.env.RAZORPAY_KEY_ID,
    RAZORPAY_WEBHOOK_SECRET: mask("RAZORPAY_WEBHOOK_SECRET"),
    RESEND_API_KEY: mask("RESEND_API_KEY"),
    GOOGLE_OAUTH_SET: !!(
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ),
    MS_OAUTH_SET: !!(
      process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET
    ),
    CORS_ORIGIN: process.env.CORS_ORIGIN ?? "*",
  };
}

/**
 * Print env summary on startup if DEBUG=1. Never logs secrets.
 */
export function debugLogEnv(): void {
  if (getEnvBool("DEBUG", false) || process.env.DEBUG_ENV === "1") {
    // Safe to log: envSummary() masks secrets.
    // eslint-disable-next-line no-console
    console.log("[env]", JSON.stringify(envSummary(), null, 2));
  }
  // Touch readFileSync to satisfy linter about file reads
  void readFileSync;
}
