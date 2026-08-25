import { describe, it, expect, vi } from "vitest";
import { resolveCheckoutMode } from "./cashfree-mode";

describe("resolveCheckoutMode", () => {
  it("returns 'sandbox' when NEXT_PUBLIC_CASHFREE_MODE is explicitly set", () => {
    vi.stubEnv("NEXT_PUBLIC_CASHFREE_MODE", "sandbox");
    vi.stubEnv("NODE_ENV", "production");
    expect(resolveCheckoutMode()).toBe("sandbox");
    vi.unstubAllEnvs();
  });

  it("returns 'production' when NEXT_PUBLIC_CASHFREE_MODE is explicitly set", () => {
    vi.stubEnv("NEXT_PUBLIC_CASHFREE_MODE", "production");
    vi.stubEnv("NODE_ENV", "development");
    expect(resolveCheckoutMode()).toBe("production");
    vi.unstubAllEnvs();
  });

  it("falls back to sandbox in development when no explicit mode", () => {
    vi.unstubAllEnvs();
    vi.stubEnv("NODE_ENV", "development");
    expect(resolveCheckoutMode()).toBe("sandbox");
    vi.unstubAllEnvs();
  });

  it("falls back to production in production when no explicit mode", () => {
    vi.unstubAllEnvs();
    vi.stubEnv("NODE_ENV", "production");
    expect(resolveCheckoutMode()).toBe("production");
    vi.unstubAllEnvs();
  });

  it("falls back to production in test environment when no explicit mode", () => {
    vi.unstubAllEnvs();
    vi.stubEnv("NODE_ENV", "test");
    expect(resolveCheckoutMode()).toBe("production");
    vi.unstubAllEnvs();
  });
});
