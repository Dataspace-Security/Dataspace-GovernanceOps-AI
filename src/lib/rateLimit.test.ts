import { describe, it, expect } from "vitest";
import { rateLimit } from "./rateLimit";

describe("rateLimit", () => {
  it("allows up to the limit then blocks", () => {
    const key = "test-key-a";
    for (let i = 0; i < 3; i++) {
      expect(rateLimit(key, 3, 60_000).ok).toBe(true);
    }
    const blocked = rateLimit(key, 3, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
  });

  it("tracks separate keys independently", () => {
    expect(rateLimit("test-key-b", 1, 60_000).ok).toBe(true);
    expect(rateLimit("test-key-b", 1, 60_000).ok).toBe(false);
    // A different key is unaffected.
    expect(rateLimit("test-key-c", 1, 60_000).ok).toBe(true);
  });

  it("resets after the window expires", () => {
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
