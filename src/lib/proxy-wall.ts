import type { Role } from "@prisma/client";

/**
 * REL-01 (docs/review/2026-11-22): the external-auditor page wall, as a pure
 * decision so it is unit-testable without a request.
 *
 * An EXTERNAL_AUDITOR is a read-only outsider confined to /auditor. The
 * member workspace pages below are off-limits to them. The proxy previously
 * enforced this by HTTP-calling its own /api/internal/session-role on every
 * request; that shared one rate-limit bucket, had no timeout, and FAILED
 * OPEN — a transient error, or the `X-Forwarded-Proto: https` →
 * `https://localhost` self-fetch bug, silently turned the whole wall off.
 * The proxy now reads the session in-process and applies THIS decision, which
 * fails closed: a blocked member path reached by a session that carried a
 * cookie but could not be read is denied, not let through.
 */

// Member-only workspace prefixes an external auditor must never reach. This is
// the global wall — it covers every page regardless of which auth helper that
// page happens to call (most governance/* pages only call requireUser(), which
// an auditor passes). `/account` and `/auditor` are intentionally NOT listed.
export const AUDITOR_BLOCKED: readonly string[] = [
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

/** True when the (locale-stripped) path is a member-only workspace segment. */
export function isAuditorBlockedPath(strippedPath: string): boolean {
  const p = strippedPath.replace(/\/+$/, ""); // tolerate a trailing slash
  return AUDITOR_BLOCKED.some(
    (seg) => p === seg || p.startsWith(seg + "/"),
  );
}

export type AuditorWallAction =
  | { action: "allow" }
  | { action: "redirect"; to: string };

/**
 * Decide what to do on a page request.
 *
 * @param blocked — isAuditorBlockedPath(locale-stripped pathname)
 * @param role — the session's role, or null when there is no valid session.
 * @param sessionUnreadable — true when the request carried a session cookie
 *   but the in-process session read failed (DB blip, malformed cookie, …).
 *
 * - Not a blocked member path → allow (the page's own guard runs).
 * - An external auditor on a blocked member path → their portal.
 * - A session we could not read on a blocked member path → DENY (fail
 *   closed, REL-01): the old wall skipped the redirect when the self-fetch
 *   errored, which is how an auditor reached member pages.
 * - Anonymous or a known member role on a blocked member path → allow; the
 *   page's own server guard (requireOrg / requireRole / role-scope, or a
 *   public render when signed out) is authoritative.
 */
export function auditorWallDecision(args: {
  blocked: boolean;
  role: Role | null;
  sessionUnreadable: boolean;
}): AuditorWallAction {
  const { blocked, role, sessionUnreadable } = args;
  if (!blocked) return { action: "allow" };
  if (role === "EXTERNAL_AUDITOR") return { action: "redirect", to: "/auditor" };
  if (sessionUnreadable) return { action: "redirect", to: "/login" };
  return { action: "allow" };
}

/**
 * REL-01 / REL-02: API paths exempt from the global per-IP limiter.
 * `/api/health` is probed by uptime monitors that arrive without an
 * X-Forwarded-For (so they would all share the one `"unknown"` bucket and
 * throttle each other), and `/api/internal/*` is called by the app itself.
 * Exempting them keeps a health-probe flood from consuming the shared API
 * budget. (Keying the limiter on an unspoofable address is REL-02, Stage 4.)
 */
export function isRateLimitExemptPath(strippedPath: string): boolean {
  return (
    strippedPath === "/api/health" || strippedPath.startsWith("/api/internal/")
  );
}
