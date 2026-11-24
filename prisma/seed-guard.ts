/**
 * Guard for `prisma/seed.ts` (docs/review/2026-11-22, SEC-01).
 *
 * The full seed creates demo users (SUPER_ADMIN, ADMIN, CONSULTANT) with a
 * known password. That is only acceptable against a local, throwaway
 * development database — never against production. This module:
 *
 *  1. Refuses to seed when the target database host is not local
 *     (localhost / 127.0.0.1 / ::1 / unix socket) or when NODE_ENV is
 *     production, unless the operator explicitly sets ALLOW_NON_LOCAL_SEED=true.
 *  2. Generates a random demo password instead of a hard-coded one, or
 *     honours a DEMO_PASSWORD env var when one is set.
 *
 * Pure functions only, so it is unit-testable without a database.
 */

import crypto from "node:crypto";

/** Structural env map so fixtures (and tests) can supply a partial env. */
export type Env = Record<string, string | undefined>;

/** Hosts that count as "local" for seeding. */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "0.0.0.0"]);

/**
 * Extract the hostname (or unix-socket path) from a Postgres connection URL.
 * Returns null when the URL cannot be parsed.
 */
export function dbHostOf(dbUrl: string): string | null {
  try {
    const u = new URL(dbUrl);
    if (u.hostname) return u.hostname;
    // Unix socket URLs look like postgresql://user?host=/var/run/postgresql
    const socket = u.searchParams.get("host");
    return socket ?? (u.pathname ? u.pathname.replace(/^\//, "") : null);
  } catch {
    return null;
  }
}

/** True when the URL points at a local (or socket) database. */
export function isLocalDbHost(dbUrl: string | undefined): boolean {
  if (!dbUrl) return false;
  const host = dbHostOf(dbUrl);
  if (host === null) return false;
  if (host.startsWith("/")) return true; // unix socket
  return LOCAL_HOSTS.has(host);
}

/** True when the operator explicitly accepted seeding a non-local database. */
export function seedOverrideSet(env: Env): boolean {
  const flag = env.ALLOW_NON_LOCAL_SEED;
  return flag === "true" || flag === "1";
}

/**
 * Throw when the seed must not run against this target.
 *
 * Refused conditions (each overridable only by ALLOW_NON_LOCAL_SEED):
 *  - no DATABASE_URL at all
 *  - host is not local (e.g. a managed Postgres hostname)
 *  - NODE_ENV === "production"
 */
export function assertSeedTargetAllowed(
  dbUrl: string | undefined,
  env: Env = process.env as Env,
): void {
  if (!dbUrl) {
    throw new Error(
      "[seed] Refusing to run: DATABASE_URL is not set. " +
        "The full seed (demo users) may only target a local development database.",
    );
  }

  const reasons: string[] = [];
  if (!isLocalDbHost(dbUrl)) {
    reasons.push(
      `the database host is not local (URL host: "${dbHostOf(dbUrl)}")`,
    );
  }
  if (env.NODE_ENV === "production") {
    reasons.push("NODE_ENV is production");
  }

  if (reasons.length === 0) return;

  if (seedOverrideSet(env)) {
    // Deliberate operator action — loud warning, no exception.
    console.warn(
      `[seed] WARNING: seeding a non-local database because ALLOW_NON_LOCAL_SEED is set (${reasons.join(
        "; ",
      )}). This creates demo users with a known password.`,
    );
    return;
  }

  throw new Error(
    `[seed] Refusing to run: ${reasons.join(
      " and ",
    )}. The full seed creates demo users (including SUPER_ADMIN) with a known password and must not run against a shared or production database. ` +
      "Seed the control library only with `npm run db:seed:prod` (prisma/seed-prod.ts). " +
      "If you deliberately need to seed demo users against a non-local database, set ALLOW_NON_LOCAL_SEED=true.",
  );
}

/**
 * The demo password for this seed run: an explicit DEMO_PASSWORD env var wins;
 * otherwise a fresh random one is generated (never a committed constant).
 */
export function demoPasswordFrom(env: Env = process.env as Env): {
  password: string;
  generated: boolean;
} {
  const explicit = env.DEMO_PASSWORD?.trim();
  if (explicit && explicit.length >= 8) {
    return { password: explicit, generated: false };
  }
  return {
    password: crypto.randomBytes(18).toString("base64url"),
    generated: true,
  };
}
