/**
 * SEBI Compliance Calendar (Sprint 40, S40-11).
 *
 * A forward-looking projection of upcoming obligation due dates over a horizon
 * (default 12 months), derived from the obligation register. Scheduled cadences
 * (quarterly / half-yearly / annual) repeat at their interval from the last
 * completion (or from "today" if never completed); continuous and event-driven
 * obligations have no calendar entries. Overdue tracking lives in the register
 * (S40-10) — the calendar is strictly forward-looking.
 *
 * Pure module — no DB, no Next. `now` is always injected for testability.
 */

import { cadenceIntervalDays, type Cadence } from "./obligations";

const DAY_MS = 86_400_000;
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY_MS);

/** Hard cap on projected occurrences per obligation (runaway guard). */
const MAX_OCCURRENCES = 60;

export type CalendarInput = {
  key: string;
  title: string;
  cadence: Cadence;
  standardCodes: string[];
  owner: string;
  lastCompletedAt: Date | null;
};

export type CalendarEntry = {
  key: string;
  title: string;
  /** Set for recurring obligation occurrences; absent for one-off deadlines. */
  cadence?: Cadence;
  /** Label for a one-off statutory deadline (e.g. "VAPT closure"), if any. */
  source?: string;
  standardCodes: string[];
  owner: string;
  dueAt: Date;
};

/** A one-off statutory deadline (VAPT / cyber-audit Table-19/22 dates, etc.). */
export type DiscreteDeadline = {
  key: string;
  title: string;
  source: string;
  owner: string;
  dueAt: Date;
};

/**
 * Map one-off statutory deadlines onto calendar entries, keeping only those that
 * fall within (now, horizon]. Past-due items live in the register / notifications.
 */
export function deadlineEntries(
  items: DiscreteDeadline[],
  now: Date,
  monthsAhead = 12,
): CalendarEntry[] {
  const horizonEnd = new Date(now);
  horizonEnd.setMonth(horizonEnd.getMonth() + monthsAhead);
  return items
    .filter((d) => d.dueAt > now && d.dueAt <= horizonEnd)
    .map((d) => ({
      key: d.key,
      title: d.title,
      source: d.source,
      standardCodes: [],
      owner: d.owner,
      dueAt: d.dueAt,
    }));
}

/** Merge + chronologically sort calendar entries from multiple sources. */
export function mergeEntries(...groups: CalendarEntry[][]): CalendarEntry[] {
  return groups.flat().sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
}

/**
 * The series of due dates for one obligation within (now, horizonEnd].
 * Returns [] for non-scheduled cadences.
 */
export function projectDueDates(
  cadence: Cadence,
  lastCompletedAt: Date | null,
  now: Date,
  horizonEnd: Date,
): Date[] {
  const interval = cadenceIntervalDays(cadence);
  if (interval === null) return [];

  let cursor = lastCompletedAt ? addDays(lastCompletedAt, interval) : now;
  // Roll forward to the first occurrence at/after now (overdue handled by register).
  let guard = 0;
  while (cursor < now && guard < MAX_OCCURRENCES) {
    cursor = addDays(cursor, interval);
    guard++;
  }
  const dates: Date[] = [];
  while (cursor <= horizonEnd && dates.length < MAX_OCCURRENCES) {
    dates.push(cursor);
    cursor = addDays(cursor, interval);
  }
  return dates;
}

/**
 * Build a flat, date-sorted list of upcoming obligation occurrences within the
 * horizon (months ahead of `now`).
 */
export function buildCalendar(
  rows: CalendarInput[],
  now: Date,
  monthsAhead = 12,
): CalendarEntry[] {
  const horizonEnd = new Date(now);
  horizonEnd.setMonth(horizonEnd.getMonth() + monthsAhead);

  const entries: CalendarEntry[] = [];
  for (const r of rows) {
    for (const dueAt of projectDueDates(
      r.cadence,
      r.lastCompletedAt,
      now,
      horizonEnd,
    )) {
      entries.push({
        key: r.key,
        title: r.title,
        cadence: r.cadence,
        standardCodes: r.standardCodes,
        owner: r.owner,
        dueAt,
      });
    }
  }
  entries.sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
  return entries;
}

export type CalendarMonth = {
  /** "YYYY-MM" sort key. */
  monthKey: string;
  /** e.g. "June 2026". */
  label: string;
  entries: CalendarEntry[];
};

/** Group calendar entries into months, in chronological order. */
export function groupByMonth(entries: CalendarEntry[]): CalendarMonth[] {
  const months = new Map<string, CalendarEntry[]>();
  for (const e of entries) {
    const y = e.dueAt.getUTCFullYear();
    const m = e.dueAt.getUTCMonth();
    const monthKey = `${y}-${String(m + 1).padStart(2, "0")}`;
    if (!months.has(monthKey)) months.set(monthKey, []);
    months.get(monthKey)!.push(e);
  }
  const MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  return [...months.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, es]) => {
      const [y, m] = monthKey.split("-").map(Number);
      return { monthKey, label: `${MONTHS[m - 1]} ${y}`, entries: es };
    });
}
