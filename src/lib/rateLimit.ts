/**
 * In-memory rate limiter (fixed window).
 *
 * Single-instance: works out of the box.
 * Multi-instance: replace the Map with Redis/Upstash so all nodes share
 * state. The public surface (`rateLimit`) is designed for either backend.
 *
 * Two scopes:
 *  - `rateLimit(key, limit, windowMs)` — per-key (user, IP, route).
 *  - `apiRateLimit(ip)` — global API rate limit applied in middleware.
 *
 * IP extraction (`clientIp`) is intentionally conservative: it uses the
 * right-most X-Forwarded-For entry (set by the nearest trusted proxy), not
 * the left-most (caller-supplied — spoofable).
 */

type Bucket = { count: number; resetAt: number };

// Two separate maps so the middleware IP-bucket can't collide with a
// user-keyed bucket.
const buckets = new Map<string, Bucket>();
const apiBuckets = new Map<string, Bucket>();

/** Global limits for the middleware (per-IP API rate limit). */
export const API_LIMIT = 100;
export const API_WINDOW_MS = 60_000;

const MAX_KEY_AGE_MS = API_WINDOW_MS * 2; // 2× window for stale-key eviction
let lastCleanup = 0;
const CLEANUP_INTERVAL_MS = 30_000; // run at most every 30 s

/** Remove stale keys from both stores. Returns count of evicted entries. */
export function _evictStaleRateLimits(): number {
  const now = Date.now();
  let evicted = 0;
  for (const store of [buckets, apiBuckets]) {
    for (const [k, b] of store) {
      if (b.resetAt + MAX_KEY_AGE_MS < now) {
        store.delete(k);
        evicted++;
      }
    }
  }
  return evicted;
}

function maybeCleanup(): void {
  if (Date.now() - lastCleanup >= CLEANUP_INTERVAL_MS) {
    _evictStaleRateLimits();
    lastCleanup = Date.now();
  }
}

/** Per-key rate limit. Use for user/IP/route-specific limits. */
export function rateLimit(
  key: string,
  limit = 5,
  windowMs = 60_000,
): { ok: boolean; retryAfter: number } {
  return bump(buckets, key, limit, windowMs);
}

/** Global API rate limit (called from middleware). */
export function apiRateLimit(ip: string): { ok: boolean; retryAfter: number } {
  return bump(apiBuckets, ip, API_LIMIT, API_WINDOW_MS);
}

function bump(
  store: Map<string, Bucket>,
  key: string,
  limit: number,
  windowMs: number,
): { ok: boolean; retryAfter: number } {
  maybeCleanup();
  const now = Date.now();
  const b = store.get(key);
  if (!b || b.resetAt < now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfter: 0 };
  }
  if (b.count >= limit) {
    return { ok: false, retryAfter: Math.ceil((b.resetAt - now) / 1000) };
  }
  b.count += 1;
  return { ok: true, retryAfter: 0 };
}

/**
 * Best-effort client IP from proxy headers.
 *
 * Uses the RIGHT-most hop (set by the nearest trusted proxy). The left-most
 * entry is caller-supplied — trusting it lets an attacker rotate XFF to
 * mint a fresh rate-limit bucket per request.
 */
export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff.split(",");
    return parts[parts.length - 1].trim();
  }
  return req.headers.get("x-real-ip") ?? "unknown";
}

/**
 * For testing — clears all buckets. Never call from production code.
 */
export function _resetRateLimitForTests(): void {
  buckets.clear();
  apiBuckets.clear();
}

/** Exposed for test setup; do not mutate from application code. */
export { buckets, apiBuckets };
