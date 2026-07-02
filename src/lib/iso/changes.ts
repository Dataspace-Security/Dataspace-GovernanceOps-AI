/**
 * Pure ISO/IEC 27001 clause 6.3 logic — when the organisation determines a need
 * for change to the ISMS, the change is carried out in a planned manner. The
 * change log records each planned change, its impact assessment and its
 * lifecycle (proposed → assessed → approved → implemented; or rejected). A
 * change is "managed" once it has a documented impact assessment. No prisma/next
 * imports → unit-testable; `now` is always injected.
 */

import type { CalendarItem, IsoObligationStatus } from "@/lib/iso/obligations";

export const ISO_CHANGE_TYPES = [
  "scope",
  "policy",
  "control",
  "process",
  "technology",
  "organizational",
  "other",
] as const;
export type IsoChangeType = (typeof ISO_CHANGE_TYPES)[number];

export const ISO_CHANGE_STATUSES = [
  "proposed",
  "assessed",
  "approved",
  "implemented",
  "rejected",
] as const;
export type IsoChangeStatus = (typeof ISO_CHANGE_STATUSES)[number];

const DAY_MS = 24 * 60 * 60 * 1000;

/** A change still in flight: not yet implemented and not rejected. */
export const isOpenChange = (status: string) =>
  status !== "implemented" && status !== "rejected";

export type ChangeLite = {
  status: string;
  impact: string | null;
};

export type ChangeRollup = {
  total: number;
  /** Changes still in flight (proposed/assessed/approved). */
  open: number;
  /** Changes carried through to implementation. */
  implemented: number;
  /** Changes rejected (decided not to proceed). */
  rejected: number;
  /** Non-rejected changes with a documented impact assessment (6.3). */
  withImpact: number;
  /** Non-rejected changes (the ones that should be managed). */
  active: number;
  /** % of active changes that have an impact assessment. */
  assessedPct: number;
  /** At least one change is on the log. */
  hasLog: boolean;
};

export function changeRollup(rows: ChangeLite[]): ChangeRollup {
  let open = 0;
  let implemented = 0;
  let rejected = 0;
  let withImpact = 0;
  let active = 0;
  for (const c of rows) {
    if (c.status === "rejected") {
      rejected++;
      continue;
    }
    active++;
    if (c.status === "implemented") implemented++;
    else open++;
    if ((c.impact ?? "").trim()) withImpact++;
  }
  return {
    total: rows.length,
    open,
    implemented,
    rejected,
    withImpact,
    active,
    assessedPct: active === 0 ? 0 : Math.round((withImpact / active) * 100),
    hasLog: rows.length > 0,
  };
}

/**
 * Forward-looking ISMS-calendar entries: each open change with a target date
 * becomes a "change_due" item. Overdue when past, due within `soonWindowDays`,
 * otherwise upcoming. Implemented/rejected or no-date changes are skipped.
 */
export function changeDueItems(
  rows: {
    id: string;
    title: string;
    ownerRole: string | null;
    status: string;
    targetDate: Date | null;
  }[],
  now: Date,
  soonWindowDays = 30,
): CalendarItem[] {
  const items: CalendarItem[] = [];
  const soonMs = soonWindowDays * DAY_MS;
  for (const c of rows) {
    if (!isOpenChange(c.status) || !c.targetDate) continue;
    const delta = c.targetDate.getTime() - now.getTime();
    const status: IsoObligationStatus =
      delta < 0 ? "overdue" : delta <= soonMs ? "due" : "upcoming";
    items.push({
      id: `change-${c.id}`,
      type: "change_due",
      title: `ISMS change: ${c.title}`,
      ownerRole: c.ownerRole,
      dueDate: c.targetDate,
      status,
    });
  }
  return items;
}
