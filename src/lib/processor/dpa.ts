import type { DpaStatus } from "@prisma/client";

/**
 * Sprint 28 — Data Processing Agreement lifecycle. Under DPDP §8(2) a fiduciary
 * may engage a processor only under a valid contract; this derives the DPA's
 * health from its lifecycle status + expiry. Pure + deterministic for testing.
 */

export type DpaState = "missing" | "active" | "expiring_soon" | "expired";

const EXPIRING_SOON_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Standard DPA flow-down obligations the fiduciary should secure (§8). */
export const FLOW_DOWN_OBLIGATIONS: { key: string; label: string }[] = [
  {
    key: "purpose_limitation",
    label: "Process only on documented instructions",
  },
  { key: "security", label: "Reasonable security safeguards" },
  { key: "breach_notice", label: "Breach notification to the fiduciary" },
  { key: "subprocessor_consent", label: "Prior consent for sub-processors" },
  { key: "deletion", label: "Delete/return data on termination" },
  { key: "audit", label: "Audit & inspection rights" },
];

/**
 * Effective DPA health. A DPA is only "valid" once signed; an expired status or
 * a past expiry date is overdue; within the window it's expiring soon.
 */
export function dpaStatus(
  status: DpaStatus,
  expiryDate: Date | null | undefined,
  now: Date,
): DpaState {
  if (status === "expired") return "expired";
  if (status !== "signed") return "missing";
  if (!expiryDate) return "active";
  const remainingMs = expiryDate.getTime() - now.getTime();
  if (remainingMs < 0) return "expired";
  if (remainingMs <= EXPIRING_SOON_DAYS * DAY_MS) return "expiring_soon";
  return "active";
}

/** A DPA state that needs attention (feeds program signals). */
export function dpaNeedsAttention(state: DpaState): boolean {
  return (
    state === "missing" || state === "expired" || state === "expiring_soon"
  );
}
