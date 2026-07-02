import type { DsrType } from "@prisma/client";

/**
 * Sprint 25 — Data Principal Request SLA logic. Pure + deterministic (callers
 * pass `now`) so it unit-tests without a clock. Default windows: 30 days for
 * rights requests, 7 days for grievances. Configurable per org via override.
 */

export const SLA_DAYS: Record<DsrType, number> = {
  access: 30,
  correction: 30,
  erasure: 30,
  nomination: 30,
  consent_withdrawal: 30,
  grievance: 7,
};

const DAY_MS = 24 * 60 * 60 * 1000;
const DUE_SOON_DAYS = 3;

/** Compute the SLA due date for a request of `type` created at `createdAt`. */
export function slaDueFor(
  type: DsrType,
  createdAt: Date,
  overrideDays?: number,
): Date {
  const days = overrideDays ?? SLA_DAYS[type];
  return new Date(createdAt.getTime() + days * DAY_MS);
}

export type SlaState = "closed" | "on_track" | "due_soon" | "overdue";

/** Classify a request's SLA standing relative to `now`. */
export function slaStatus(
  dueAt: Date,
  now: Date,
  closedAt?: Date | null,
): SlaState {
  if (closedAt) return "closed";
  const remainingMs = dueAt.getTime() - now.getTime();
  if (remainingMs < 0) return "overdue";
  if (remainingMs <= DUE_SOON_DAYS * DAY_MS) return "due_soon";
  return "on_track";
}
