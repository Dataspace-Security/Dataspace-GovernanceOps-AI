/**
 * Sprint 26 — breach-notification clock. Under the DPDP 2025 Draft Rules a
 * Data Fiduciary must give the Data Protection Board details within 72 hours of
 * becoming aware of a personal-data breach. Pure + deterministic (callers pass
 * `now`) so it unit-tests without a clock.
 */

const BOARD_HOURS = 72;
const DUE_SOON_HOURS = 24;
const HOUR_MS = 60 * 60 * 1000;

/** Board-notification deadline = 72h from the "aware"/discovery timestamp. */
export function boardDeadline(discoveredAt: Date): Date {
  return new Date(discoveredAt.getTime() + BOARD_HOURS * HOUR_MS);
}

export type ClockState = "done" | "on_track" | "due_soon" | "overdue";

/** Classify the Board-notification clock relative to `now`. */
export function clockStatus(
  deadline: Date,
  now: Date,
  boardNotifiedAt?: Date | null,
): ClockState {
  if (boardNotifiedAt) return "done";
  const remainingMs = deadline.getTime() - now.getTime();
  if (remainingMs < 0) return "overdue";
  if (remainingMs <= DUE_SOON_HOURS * HOUR_MS) return "due_soon";
  return "on_track";
}

/** Whole hours remaining until the deadline (negative if past). */
export function hoursToDeadline(deadline: Date, now: Date): number {
  return Math.floor((deadline.getTime() - now.getTime()) / HOUR_MS);
}
