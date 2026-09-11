import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  resolveCheckoutMode,
  isCashfreeTestCredentials,
} from "./cashfree-mode";

describe("resolveCheckoutMode", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.stubEnv("CASHFREE_APP_ID", "");
    vi.stubEnv("CASHFREE_SECRET_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_CASHFREE_APP_ID", "");
    vi.stubEnv("NEXT_PUBLIC_CASHFREE_MODE", "");
  });

  it("returns 'sandbox' when NEXT_PUBLIC_CASHFREE_MODE is explicitly set", () => {
    vi.stubEnv("NEXT_PUBLIC_CASHFREE_MODE", "sandbox");
    vi.stubEnv("NODE_ENV", "production");
    expect(resolveCheckoutMode()).toBe("sandbox");
  });

  it("returns 'production' when NEXT_PUBLIC_CASHFREE_MODE is explicitly set", () => {
    vi.stubEnv("NEXT_PUBLIC_CASHFREE_MODE", "production");
    vi.stubEnv("NODE_ENV", "development");
    expect(resolveCheckoutMode()).toBe("production");
  });

  it("uses sandbox when Cashfree TEST credentials are present", () => {
    vi.stubEnv("CASHFREE_APP_ID", "TESTexampleappid");
    vi.stubEnv("CASHFREE_SECRET_KEY", "cfsk_ma_test_example");
    vi.stubEnv("NODE_ENV", "production");
    expect(resolveCheckoutMode()).toBe("sandbox");
    expect(isCashfreeTestCredentials()).toBe(true);
  });

  it("uses production when live Cashfree credentials are present", () => {
    vi.stubEnv("CASHFREE_APP_ID", "1234567890abcdef");
    vi.stubEnv("CASHFREE_SECRET_KEY", "cfsk_ma_prod_example");
    vi.stubEnv("NODE_ENV", "development");
    expect(resolveCheckoutMode()).toBe("production");
    expect(isCashfreeTestCredentials()).toBe(false);
  });

  it("falls back to sandbox in development when no credentials", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(resolveCheckoutMode()).toBe("sandbox");
  });

  it("falls back to production in production when no credentials", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(resolveCheckoutMode()).toBe("production");
  });
});
