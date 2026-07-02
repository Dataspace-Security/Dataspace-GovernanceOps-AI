/**
 * Pure ISO/IEC 27001 clause 7.4 communication logic — the internal and external
 * information-security communications the ISMS must determine and perform (what,
 * when, with whom, who communicates, and through which channel). Each entry has
 * a cadence; a communication logged later than one cadence ago is overdue. The
 * rollup feeds the communication register page, the dashboard tile and the audit
 * pack. No prisma/next imports → unit-testable; `now` is always injected.
 */

import type { CalendarItem, IsoObligationStatus } from "@/lib/iso/obligations";

export const ISO_COMMUNICATION_DIRECTIONS = [
  "internal",
  "external",
  "both",
] as const;
export type IsoCommunicationDirection =
  (typeof ISO_COMMUNICATION_DIRECTIONS)[number];

export const ISO_COMMUNICATION_CADENCES = [
  "continuous",
  "weekly",
  "monthly",
  "quarterly",
  "annual",
  "event_driven",
  "adhoc",
] as const;
export type IsoCommunicationCadence =
  (typeof ISO_COMMUNICATION_CADENCES)[number];

export const ISO_COMMUNICATION_STATUSES = ["active", "retired"] as const;
export type IsoCommunicationStatus =
  (typeof ISO_COMMUNICATION_STATUSES)[number];

const isActiveCommunication = (status: string) => status === "active";

/** Counts toward internal-side reach (internal communications + both). */
const isInternal = (direction: string) =>
  direction === "internal" || direction === "both";
/** Counts toward external-side reach (external communications + both). */
const isExternal = (direction: string) =>
  direction === "external" || direction === "both";

/**
 * Days in one communication cadence. "continuous", "event_driven" and "adhoc"
 * have no discrete recurring due date → null (nothing scheduled / never overdue
 * on a fixed clock).
 */
export function communicationCadenceDays(cadence: string): number | null {
  switch (cadence) {
    case "weekly":
      return 7;
    case "monthly":
      return 30;
    case "quarterly":
      return 91;
    case "annual":
      return 365;
    default:
      return null;
  }
}

export type CommunicationFreshness = "current" | "overdue" | "never";

/**
 * Whether the latest communication is still within its cadence. "never" when
 * none has been logged; a cadence with no fixed clock (continuous/event/adhoc)
 * with a logged communication is always current; a periodic one is overdue once
 * `communicationCadenceDays` has elapsed since the last communication.
 */
export function communicationFreshness(
  lastCommunicatedAt: Date | null,
  cadence: string,
  now: Date,
): CommunicationFreshness {
  if (!lastCommunicatedAt) return "never";
  const days = communicationCadenceDays(cadence);
  if (days == null) return "current";
  const nextDue = lastCommunicatedAt.getTime() + days * 24 * 60 * 60 * 1000;
  return now.getTime() > nextDue ? "overdue" : "current";
}

export type CommunicationLite = {
  status: string;
  direction: string;
  cadence: string;
  lastCommunicatedAt: Date | null;
};

export type CommunicationRollup = {
  total: number;
  /** Active communications (the plan currently in operation). */
  active: number;
  /** Active internal communications (direction internal|both). */
  internal: number;
  /** Active external communications (direction external|both). */
  external: number;
  /** Active communications logged at least once. */
  performed: number;
  /** Active communications whose latest log is older than one cadence. */
  overdue: number;
  /** Active communications never performed yet. */
  never: number;
  /** % of active communications with a current (in-cadence) log. */
  currentPct: number;
  /** At least one active communication is on the register (a plan exists). */
  hasPlan: boolean;
};

export function communicationRollup(
  rows: CommunicationLite[],
  now: Date = new Date(),
): CommunicationRollup {
  let active = 0;
  let internal = 0;
  let external = 0;
  let performed = 0;
  let overdue = 0;
  let never = 0;
  let current = 0;
  for (const c of rows) {
    if (!isActiveCommunication(c.status)) continue;
    active++;
    if (isInternal(c.direction)) internal++;
    if (isExternal(c.direction)) external++;
    const f = communicationFreshness(c.lastCommunicatedAt, c.cadence, now);
    if (f === "never") never++;
    else {
      performed++;
      if (f === "overdue") overdue++;
      else current++;
    }
  }
  return {
    total: rows.length,
    active,
    internal,
    external,
    performed,
    overdue,
    never,
    currentPct: active === 0 ? 0 : Math.round((current / active) * 100),
    hasPlan: active > 0,
  };
}

/**
 * Forward-looking ISMS-calendar entries: for each active periodic communication
 * logged at least once, the next-due date (last + cadence). Overdue when past,
 * due within `soonWindowDays`, otherwise upcoming. Continuous/event/adhoc
 * cadences and never-logged ones have no scheduled date and are skipped.
 */
export function communicationReviewItems(
  rows: {
    id: string;
    topic: string;
    ownerRole: string | null;
    status: string;
    cadence: string;
    lastCommunicatedAt: Date | null;
  }[],
  now: Date,
  soonWindowDays = 14,
): CalendarItem[] {
  const items: CalendarItem[] = [];
  const soonMs = soonWindowDays * 24 * 60 * 60 * 1000;
  for (const c of rows) {
    if (!isActiveCommunication(c.status) || !c.lastCommunicatedAt) continue;
    const days = communicationCadenceDays(c.cadence);
    if (days == null) continue; // no fixed clock → nothing to schedule
    const nextDue = new Date(
      c.lastCommunicatedAt.getTime() + days * 24 * 60 * 60 * 1000,
    );
    const delta = nextDue.getTime() - now.getTime();
    const status: IsoObligationStatus =
      delta < 0 ? "overdue" : delta <= soonMs ? "due" : "upcoming";
    items.push({
      id: `comm-${c.id}`,
      type: "communication_due",
      title: `Communication due: ${c.topic}`,
      ownerRole: c.ownerRole,
      dueDate: nextDue,
      status,
    });
  }
  return items;
}
