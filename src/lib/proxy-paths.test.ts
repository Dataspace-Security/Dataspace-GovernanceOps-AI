import { describe, it, expect } from "vitest";

// Extract pure path-stripping helpers from proxy.ts logic.
// We replicate the exact implementations (they have no external deps)
// so the tests run in vitest's node environment without importing next-intl.

// Mirror the routing.locales set from the real file.
const LOCALES = ["en", "hi"];
const DEFAULT_LOCALE = "en";

const AUTH_ROUTE_PREFIXES = new Set([
  "sign-up",
  "sign-in",
  "sign-out",
  "verify-email",
  "forget-password",
  "reset-password",
  "callback",
  "providers",
  "csrf",
  "delete-user",
  "link-account",
  "unlink-account",
  "update-profile",
  "change-password",
]);

const CSRF_EXEMPT_API_PREFIXES = [
  "/api/auth/",
  "/api/internal/",
  "/api/payments/webhook",
  "/api/payments/webhook/cashfree",
  "/api/cron/",
  "/api/consent-manager/",
];

function localeOf(pathname: string): string {
  const seg = pathname.split("/")[1];
  return LOCALES.includes(seg) ? seg : DEFAULT_LOCALE;
}

function stripLocale(pathname: string): string {
  const seg = pathname.split("/")[1];
  if (LOCALES.includes(seg)) {
    return pathname.slice(seg.length + 1) || "/";
  }
  return pathname;
}

function isProtectedApiPath(pathname: string): boolean {
  const apiPath = stripLocale(pathname);
  return pathname.startsWith("/api") || apiPath.startsWith("/api");
}

function isCsrfExemptApiPath(pathname: string): boolean {
  const apiPath = stripLocale(pathname);
  return CSRF_EXEMPT_API_PREFIXES.some((prefix) => apiPath.startsWith(prefix));
}

function isAuthPrefix(pathname: string): boolean {
  const apiPath = stripLocale(pathname)
    .replace(/^\/api\/auth\//, "")
    .split("/")[0];
  return AUTH_ROUTE_PREFIXES.has(apiPath);
}

// ── Tests ──────────────────────────────────────────────────────

describe("localeOf", () => {
  it("returns the locale prefix when present", () => {
    expect(localeOf("/en/dashboard")).toBe("en");
    expect(localeOf("/hi/signup")).toBe("hi");
  });

  it("returns default locale when no locale prefix", () => {
    expect(localeOf("/dashboard")).toBe("en");
    expect(localeOf("/")).toBe("en");
  });

  it("returns default locale for unknown prefix", () => {
    expect(localeOf("/fr/dashboard")).toBe("en");
  });
});

describe("stripLocale", () => {
  it("removes the locale prefix, keeping the leading slash", () => {
    expect(stripLocale("/en/dashboard")).toBe("/dashboard");
    expect(stripLocale("/hi/signup")).toBe("/signup");
  });

  it("returns / for root after locale", () => {
    expect(stripLocale("/en/")).toBe("/");
    expect(stripLocale("/en")).toBe("/");
  });

  it("returns unchanged path when no locale prefix", () => {
    expect(stripLocale("/dashboard")).toBe("/dashboard");
    expect(stripLocale("/")).toBe("/");
  });

  it("does not strip unknown prefixes", () => {
    expect(stripLocale("/fr/dashboard")).toBe("/fr/dashboard");
  });
});

describe("isProtectedApiPath", () => {
  it("detects bare /api paths", () => {
    expect(isProtectedApiPath("/api/users")).toBe(true);
    expect(isProtectedApiPath("/api/dashboard")).toBe(true);
  });

  it("detects localized /api paths", () => {
    expect(isProtectedApiPath("/en/api/users")).toBe(true);
    expect(isProtectedApiPath("/hi/api/compliance")).toBe(true);
  });

  it("returns false for non-api paths", () => {
    expect(isProtectedApiPath("/dashboard")).toBe(false);
    expect(isProtectedApiPath("/login")).toBe(false);
    expect(isProtectedApiPath("/")).toBe(false);
  });

  it("returns false for embed pages", () => {
    expect(isProtectedApiPath("/embed/notice")).toBe(false);
    expect(isProtectedApiPath("/en/embed/consent")).toBe(false);
  });
});

describe("isCsrfExemptApiPath", () => {
  it("exempts Better Auth routes (/api/auth/*)", () => {
    expect(isCsrfExemptApiPath("/api/auth/sign-in/email")).toBe(true);
    expect(isCsrfExemptApiPath("/api/auth/sign-up/email")).toBe(true);
    expect(isCsrfExemptApiPath("/api/auth/providers")).toBe(true);
    expect(isCsrfExemptApiPath("/api/auth/get-session")).toBe(true);
  });

  it("exempts localized auth routes", () => {
    expect(isCsrfExemptApiPath("/en/api/auth/sign-in/email")).toBe(true);
    expect(isCsrfExemptApiPath("/hi/api/auth/get-session")).toBe(true);
  });

  it("exempts internal routes (/api/internal/*)", () => {
    expect(isCsrfExemptApiPath("/api/internal/session-role")).toBe(true);
    expect(isCsrfExemptApiPath("/en/api/internal/session-role")).toBe(true);
  });

  it("exempts payment webhook routes", () => {
    expect(isCsrfExemptApiPath("/api/payments/webhook")).toBe(true);
    expect(isCsrfExemptApiPath("/api/payments/webhook/cashfree")).toBe(true);
  });

  it("exempts cron and consent-manager routes", () => {
    expect(isCsrfExemptApiPath("/api/cron/cleanup")).toBe(true);
    expect(isCsrfExemptApiPath("/api/consent-manager/export")).toBe(true);
  });

  it("does NOT exempt regular API paths", () => {
    expect(isCsrfExemptApiPath("/api/users")).toBe(false);
    expect(isCsrfExemptApiPath("/api/frameworks")).toBe(false);
    expect(isCsrfExemptApiPath("/en/api/dashboard")).toBe(false);
  });
});

describe("isAuthPrefix (Better Auth sub-route detection)", () => {
  it("identifies Better Auth sub-routes that are in AUTH_ROUTE_PREFIXES", () => {
    expect(isAuthPrefix("/api/auth/sign-in/email")).toBe(true);
    expect(isAuthPrefix("/api/auth/sign-up/email")).toBe(true);
    expect(isAuthPrefix("/api/auth/providers")).toBe(true);
    expect(isAuthPrefix("/api/auth/sign-out")).toBe(true);
    expect(isAuthPrefix("/api/auth/verify-email")).toBe(true);
    expect(isAuthPrefix("/api/auth/forget-password")).toBe(true);
    expect(isAuthPrefix("/api/auth/reset-password")).toBe(true);
    expect(isAuthPrefix("/api/auth/callback")).toBe(true);
    expect(isAuthPrefix("/api/auth/csrf")).toBe(true);
  });

  it("identifies localized auth sub-routes", () => {
    expect(isAuthPrefix("/en/api/auth/sign-in/email")).toBe(true);
    expect(isAuthPrefix("/hi/api/auth/sign-up/email")).toBe(true);
  });

  it("returns false for non-auth API paths", () => {
    expect(isAuthPrefix("/api/users")).toBe(false);
    expect(isAuthPrefix("/api/frameworks")).toBe(false);
    expect(isAuthPrefix("/api/internal/session-role")).toBe(false);
  });

  // get-session and list-sessions are CSRF-exempt via the /api/auth/ prefix
  // match in isCsrfExemptApiPath, not via AUTH_ROUTE_PREFIXES.
  it("get-session/list-sessions are not in AUTH_ROUTE_PREFIXES (handled by CSRF exempt check)", () => {
    expect(isAuthPrefix("/api/auth/get-session")).toBe(false);
    expect(isAuthPrefix("/api/auth/list-sessions")).toBe(false);
    // But they ARE CSRF-exempt:
    expect(isCsrfExemptApiPath("/api/auth/get-session")).toBe(true);
    expect(isCsrfExemptApiPath("/api/auth/list-sessions")).toBe(true);
  });
});
