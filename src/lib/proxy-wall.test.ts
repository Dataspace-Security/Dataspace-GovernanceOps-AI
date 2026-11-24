import { describe, it, expect } from "vitest";
import {
  auditorWallDecision,
  isAuditorBlockedPath,
  isRateLimitExemptPath,
  AUDITOR_BLOCKED,
} from "./proxy-wall";

/**
 * REL-01 / REL-02 (docs/review/2026-11-22): the external-auditor page wall was
 * enforced in the proxy by HTTP-calling the app's own /api/internal/session-role
 * on every request. That call shared one rate-limit bucket (100/min, all
 * visitors), had no timeout, and FAILED OPEN — when it 429'd or the
 * `X-Forwarded-Proto: https` → `https://localhost` self-fetch bug made it throw,
 * the wall was silently off and an auditor could open member pages. These tests
 * pin the fail-closed replacement plus the health/internal limiter exemption.
 */
describe("isAuditorBlockedPath", () => {
  it("matches a blocked member segment and its sub-paths", () => {
    expect(isAuditorBlockedPath("/dashboard")).toBe(true);
    expect(isAuditorBlockedPath("/governance/dpr")).toBe(true);
    expect(isAuditorBlockedPath("/billing/")).toBe(true);
  });

  it("does not match the auditor portal, the account page, or public pages", () => {
    expect(isAuditorBlockedPath("/auditor")).toBe(false);
    expect(isAuditorBlockedPath("/account")).toBe(false);
    expect(isAuditorBlockedPath("/pricing")).toBe(false);
    expect(isAuditorBlockedPath("/login")).toBe(false);
  });

  it("does not over-match a sibling that merely starts with the same text", () => {
    // /frameworks-x is not /frameworks.
    expect(isAuditorBlockedPath("/frameworks-x")).toBe(false);
  });
});

describe("auditorWallDecision (fail closed)", () => {
  it("allows a non-blocked page for any role, including auditor", () => {
    expect(
      auditorWallDecision({
        blocked: false,
        role: "EXTERNAL_AUDITOR",
        sessionUnreadable: false,
      }),
    ).toEqual({ action: "allow" });
    expect(
      auditorWallDecision({
        blocked: false,
        role: null,
        sessionUnreadable: false,
      }),
    ).toEqual({ action: "allow" });
  });

  it("redirects an external auditor to their portal on a blocked member page", () => {
    expect(
      auditorWallDecision({
        blocked: true,
        role: "EXTERNAL_AUDITOR",
        sessionUnreadable: false,
      }),
    ).toEqual({ action: "redirect", to: "/auditor" });
  });

  it("FAILS CLOSED: an unreadable session on a blocked member page is denied, not allowed (the REL-01 exploit)", () => {
    // Old behaviour: the self-fetch 429'd / threw → role null → wall skipped →
    // the auditor reached /dashboard. New behaviour: session cookie present but
    // unreadable on a member-only path → deny.
    expect(
      auditorWallDecision({
        blocked: true,
        role: null,
        sessionUnreadable: true,
      }),
    ).toEqual({ action: "redirect", to: "/login" });
  });

  it("allows a known member role on a blocked member page (page guard is authoritative)", () => {
    for (const role of [
      "ADMIN",
      "MEMBER",
      "SUPER_ADMIN",
      "CONSULTANT",
      "STORE_MANAGER",
    ] as const) {
      expect(
        auditorWallDecision({ blocked: true, role, sessionUnreadable: false }),
      ).toEqual({
        action: "allow",
      });
    }
  });

  it("allows an anonymous visitor (no session) on a blocked page — the page renders its public/sign-in state", () => {
    // Anonymous is not a security failure: no session means no data access.
    // The page's own guard redirects to login.
    expect(
      auditorWallDecision({
        blocked: true,
        role: null,
        sessionUnreadable: false,
      }),
    ).toEqual({ action: "allow" });
  });
});

describe("isRateLimitExemptPath (REL-02)", () => {
  it("exempts the health endpoint and internal routes from the IP limiter", () => {
    expect(isRateLimitExemptPath("/api/health")).toBe(true);
    expect(isRateLimitExemptPath("/api/internal/session-role")).toBe(true);
  });

  it("does not exempt a regular API path", () => {
    expect(isRateLimitExemptPath("/api/billing/plan")).toBe(false);
    expect(isRateLimitExemptPath("/api/health/extra")).toBe(false);
  });
});

describe("AUDITOR_BLOCKED is exhaustive for the register's list", () => {
  it("contains every member segment the proxy used to block", () => {
    const expected = [
      "/frameworks",
      "/sebi",
      "/dashboard",
      "/controls",
      "/compliance",
      "/governance",
      "/audit-readiness",
      "/trust",
      "/ai",
      "/reports",
      "/approvals",
      "/consultant",
      "/board",
      "/billing",
      "/admin",
      "/action-center",
      "/group",
      "/store",
      "/franchise",
    ];
    for (const seg of expected) expect(AUDITOR_BLOCKED).toContain(seg);
    expect(AUDITOR_BLOCKED).toHaveLength(expected.length);
  });
});
