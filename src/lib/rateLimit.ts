// Minimal in-memory fixed-window rate limiter. Good enough to blunt abuse on
// a single instance; swap for Redis/Upstash in a multi-instance deployment.
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function rateLimit(
  key: string,
  limit = 5,
  windowMs = 60_000,
): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfter: 0 };
  }
  if (b.count >= limit) {
    return { ok: false, retryAfter: Math.ceil((b.resetAt - now) / 1000) };
  }
  b.count += 1;
  return { ok: true, retryAfter: 0 };
}

/** Best-effort client IP from proxy headers. */
export function clientIp(req: Request) {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    // Use the RIGHT-most hop: it is appended by the nearest (trusted) proxy.
    // Left-most entries are caller-supplied — trusting them lets an attacker
    // rotate the header to mint a fresh rate-limit bucket per request.
    const parts = xff.split(",");
    return parts[parts.length - 1].trim();
  }
  return req.headers.get("x-real-ip") ?? "unknown";
}
