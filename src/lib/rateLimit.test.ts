import { describe, it, expect } from "vitest";
import {
  rateLimit,
  _resetRateLimitForTests,
  _evictStaleRateLimits,
  buckets,
} from "./rateLimit";

describe("rateLimit", () => {
  it("allows up to the limit then blocks", () => {
    _resetRateLimitForTests();
    const key = "test-key-a";
    for (let i = 0; i < 3; i++) {
      expect(rateLimit(key, 3, 60_000).ok).toBe(true);
    }
    const blocked = rateLimit(key, 3, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
  });

  it("tracks separate keys independently", () => {
    _resetRateLimitForTests();
    expect(rateLimit("test-key-b", 1, 60_000).ok).toBe(true);
    expect(rateLimit("test-key-b", 1, 60_000).ok).toBe(false);
    // A different key is unaffected.
    expect(rateLimit("test-key-c", 1, 60_000).ok).toBe(true);
  });

  it("resets after the window expires", () => {
    _resetRateLimitForTests();
    const key = "test-key-d";
    expect(rateLimit(key, 1, 1).ok).toBe(true);
    // Window of 1ms has already passed by the next tick.
    return new Promise((resolve) => {
      setTimeout(() => {
        expect(rateLimit(key, 1, 1).ok).toBe(true);
        resolve(null);
      }, 5);
    });
  });
});

describe("rateLimit — stale-key eviction", () => {
  const STALE_AGE_MS = 180_000; // 3 minutes (well over 2× default 60s window)

  it("evicts keys older than 2× the default window", () => {
    _resetRateLimitForTests();

    // Inject a stale bucket directly by mutating the internal store.
    const staleKey = "evict-stale-test";
    buckets.set(staleKey, {
      count: 5,
      resetAt: Date.now() - STALE_AGE_MS,
    });

    const evicted = _evictStaleRateLimits();
    expect(evicted).toBeGreaterThanOrEqual(1);
    expect(buckets.has(staleKey)).toBe(false);

    _resetRateLimitForTests();
  });

  it("keeps fresh keys", () => {
    _resetRateLimitForTests();

    const key = "evict-keep-fresh";
    rateLimit(key, 1, 1);
    _evictStaleRateLimits();
    // Should still exist (resetAt is ~now, not older than 2× window)
    expect(buckets.has(key)).toBe(true);

    _resetRateLimitForTests();
  });
});

describe("rateLimit — user.id keys", () => {
  it("throttles correctly keyed on user.id", () => {
    _resetRateLimitForTests();

    const userId = "user-abc-123";
    // Allow 2, then block.
    expect(rateLimit(`ai-policy:${userId}`, 2, 60_000).ok).toBe(true);
    expect(rateLimit(`ai-policy:${userId}`, 2, 60_000).ok).toBe(true);
    const blocked = rateLimit(`ai-policy:${userId}`, 2, 60_000);
    expect(blocked.ok).toBe(false);

    // A different user.id is independent.
    const otherUser = "user-xyz-999";
    expect(rateLimit(`ai-policy:${otherUser}`, 2, 60_000).ok).toBe(true);

    _resetRateLimitForTests();
  });
});
