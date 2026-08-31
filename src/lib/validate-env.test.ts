import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { validateEnv } from "./validate-env";

describe("validateEnv", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("does not throw during Next.js build phase even if production env vars are missing", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    process.env.NEXT_PHASE = "phase-production-build";
    delete process.env.AUTH_URL;
    delete process.env.AUTH_SECRET;
    delete process.env.DATABASE_URL;

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(() => validateEnv()).not.toThrow();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining(
        "[BUILD_WARN] Skipping runtime env throw during build phase",
      ),
    );
  });

  it("populates AUTH_URL fallback from COOLIFY_URL", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    process.env.NEXT_PHASE = "phase-production-build";
    delete process.env.AUTH_URL;
    delete process.env.NEXTAUTH_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    process.env.COOLIFY_URL =
      "https://staging-governanceops.dataspacesecurity.com:3000";

    validateEnv();

    expect(process.env.AUTH_URL).toBe(
      "https://staging-governanceops.dataspacesecurity.com:3000",
    );
  });

  it("throws in production runtime if required env vars are missing", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.NEXT_PHASE;
    delete process.env.AUTH_URL;
    delete process.env.AUTH_SECRET;
    delete process.env.APP_ENCRYPTION_KEY;
    delete process.env.DATABASE_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;

    expect(() => validateEnv()).toThrow(
      "Missing required env vars in production",
    );
  });
});
