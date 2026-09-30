import { clsx, type ClassValue } from "clsx";
import type { Role } from "@prisma/client";

/** Tiny class-name combiner used across components. */
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export const roleRank: Record<Role, number> = {
  VISITOR: 0,
  // External auditor is a read-only outsider — rank 0 so it never satisfies
  // hasRole(role, "MEMBER"/"ADMIN"); its access is gated by AuditorScope +
  // requireAuditorFramework(), not by rank.
  EXTERNAL_AUDITOR: 0,
  // Store Manager is a scoped operational role (MEMBER-level rank); its store
  // isolation is enforced by requireStoreScope(), not by rank.
  STORE_MANAGER: 1,
  MEMBER: 1,
  CONSULTANT: 2,
  ADMIN: 3,
  SUPER_ADMIN: 4,
};

/** Pure, client-safe role comparison. */
export function hasRole(role: Role, min: Role) {
  return roleRank[role] >= roleRank[min];
}

/**
 * Default landing after login (Sprint 40, S43). A CONSULTANT has no own-org
 * framework workspace (orgId is null) — they deliver compliance for client
 * orgs, so they land on their consultant workspace and pick a framework
 * per-client from there. Everyone else lands on the Framework launcher — the
 * standalone frameworks they own or can buy — and opens an individual
 * framework's workspace from there. (Per-framework workspaces are mapped in
 * `frameworkWorkspacePath`.)
 */
/**
 * Roles that operate outside a single organisation (no orgId on the user row).
 * Client-safe; the server session helpers import it from here.
 */
export const ORGLESS_ROLES: ReadonlySet<Role> = new Set<Role>([
  "CONSULTANT",
  "EXTERNAL_AUDITOR",
]);

/** True when a user with this role must belong to an organisation. */
export function isOrgScopedRole(role?: Role): boolean {
  return !role || !ORGLESS_ROLES.has(role);
}

export function homePathForRole(role?: Role): string {
  if (role === "CONSULTANT") return "/consultant";
  // External auditors live entirely in their read-only portal.
  if (role === "EXTERNAL_AUDITOR") return "/auditor";
  return "/frameworks";
}

/**
 * Escape the five HTML metacharacters so untrusted user input can't inject
 * markup when interpolated into an HTML string (e.g. an outbound email body).
 * Pure + client-safe.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Format a paise (INR minor unit) integer as ₹ rupees. */
export function formatPrice(paise: number, currency = "INR") {
  const amount = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}
