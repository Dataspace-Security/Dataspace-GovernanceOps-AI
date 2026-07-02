/**
 * Audit Pack public-share logic (Sprint 34). A share is downloadable only when
 * it is enabled AND (has no expiry OR the expiry is still in the future).
 */

export type ShareState = {
  enabled: boolean;
  expiresAt: Date | null;
};

/** Pure: is this public share currently downloadable? */
export function isShareActive(
  share: ShareState | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!share || !share.enabled) return false;
  if (share.expiresAt && share.expiresAt <= now) return false;
  return true;
}

export type ShareStatus = "active" | "expired" | "disabled";

/** Pure: a one-word status for the admin shares list. */
export function shareStatusLabel(
  share: ShareState,
  now: Date = new Date(),
): ShareStatus {
  if (!share.enabled) return "disabled";
  if (share.expiresAt && share.expiresAt <= now) return "expired";
  return "active";
}

/** Default public-link lifetime: 30 days from creation. */
export const DEFAULT_SHARE_DAYS = 30;

/** Pure: compute an expiry `days` from `now` (clamped to ≥ 1 day). */
export function expiryFromNow(days: number, now: Date = new Date()): Date {
  const d = Math.max(1, Math.floor(days));
  return new Date(now.getTime() + d * 24 * 60 * 60 * 1000);
}
