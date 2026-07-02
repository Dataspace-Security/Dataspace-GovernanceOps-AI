/**
 * Pure ISO/IEC 27001 clause 5.3 logic — the roles, responsibilities and
 * authorities relevant to the ISMS that top management assigns and
 * communicates. Clause 5.3 mandates two assignments in particular: (a) a role
 * accountable for ensuring the ISMS conforms to ISO/IEC 27001, and (b) a role
 * that reports on ISMS performance to top management. A role is "assigned" once
 * a person holds it. Roles are reviewed periodically so the register stays
 * current. No prisma/next imports → unit-testable; `now` is always injected.
 */

import type { CalendarItem, IsoObligationStatus } from "@/lib/iso/obligations";

export const ISO_ROLE_AREAS = [
  "governance",
  "risk",
  "operations",
  "incident",
  "audit",
  "compliance",
  "hr",
  "other",
] as const;
export type IsoRoleArea = (typeof ISO_ROLE_AREAS)[number];

export const ISO_ROLE_STATUSES = ["active", "vacant", "retired"] as const;
export type IsoRoleStatus = (typeof ISO_ROLE_STATUSES)[number];

const DAY_MS = 24 * 60 * 60 * 1000;

/** Active = a role currently part of the ISMS (vacant/retired are excluded). */
const isActiveRole = (status: string) => status === "active";

/** A role whose review date has passed is overdue for re-confirmation. */
export function roleReviewOverdue(
  nextReviewDate: Date | null,
  now: Date,
): boolean {
  return !!nextReviewDate && nextReviewDate.getTime() < now.getTime();
}

export type RoleLite = {
  status: string;
  assignee: string | null;
  authority: string | null;
  ensuresConformance: boolean;
  reportsPerformance: boolean;
  nextReviewDate: Date | null;
};

export type RolesRollup = {
  total: number;
  /** Active roles (the register currently in operation). */
  active: number;
  /** Active roles with a named person assigned. */
  assigned: number;
  /** Active roles with no person assigned yet (a vacancy gap). */
  unassigned: number;
  /** Roles explicitly marked vacant. */
  vacant: number;
  /** Active roles whose delegated authorities are documented. */
  withAuthority: number;
  /** Active roles whose periodic review date has passed. */
  overdueReviews: number;
  /** A live role is accountable for ISMS conformance (clause 5.3 a). */
  conformanceAssigned: boolean;
  /** A live role reports ISMS performance to top management (clause 5.3 b). */
  performanceAssigned: boolean;
  /** Both mandatory 5.3 assignments are covered by assigned roles. */
  mandatoryCovered: boolean;
  /** % of active roles that have a person assigned. */
  assignedPct: number;
  /** At least one active role is on the register. */
  hasRegister: boolean;
};

export function rolesRollup(
  rows: RoleLite[],
  now: Date = new Date(),
): RolesRollup {
  let active = 0;
  let assigned = 0;
  let vacant = 0;
  let withAuthority = 0;
  let overdueReviews = 0;
  let conformanceAssigned = false;
  let performanceAssigned = false;
  for (const r of rows) {
    if (r.status === "vacant") vacant++;
    if (!isActiveRole(r.status)) continue;
    active++;
    const hasPerson = !!(r.assignee ?? "").trim();
    if (hasPerson) assigned++;
    if ((r.authority ?? "").trim()) withAuthority++;
    if (roleReviewOverdue(r.nextReviewDate, now)) overdueReviews++;
    // The mandatory 5.3 duties only count when a person actually holds the role.
    if (hasPerson && r.ensuresConformance) conformanceAssigned = true;
    if (hasPerson && r.reportsPerformance) performanceAssigned = true;
  }
  return {
    total: rows.length,
    active,
    assigned,
    unassigned: active - assigned,
    vacant,
    withAuthority,
    overdueReviews,
    conformanceAssigned,
    performanceAssigned,
    mandatoryCovered: conformanceAssigned && performanceAssigned,
    assignedPct: active === 0 ? 0 : Math.round((assigned / active) * 100),
    hasRegister: active > 0,
  };
}

/**
 * Forward-looking ISMS-calendar entries: each active role with a next-review
 * date becomes a "role_review" item. Overdue when past, due within
 * `soonWindowDays`, otherwise upcoming. Vacant/retired or no-date roles skipped.
 */
export function roleReviewItems(
  rows: {
    id: string;
    roleTitle: string;
    assignee: string | null;
    status: string;
    nextReviewDate: Date | null;
  }[],
  now: Date,
  soonWindowDays = 30,
): CalendarItem[] {
  const items: CalendarItem[] = [];
  const soonMs = soonWindowDays * DAY_MS;
  for (const r of rows) {
    if (!isActiveRole(r.status) || !r.nextReviewDate) continue;
    const delta = r.nextReviewDate.getTime() - now.getTime();
    const status: IsoObligationStatus =
      delta < 0 ? "overdue" : delta <= soonMs ? "due" : "upcoming";
    items.push({
      id: `role-${r.id}`,
      type: "role_review",
      title: `Role review: ${r.roleTitle}`,
      ownerRole: r.assignee,
      dueDate: r.nextReviewDate,
      status,
    });
  }
  return items;
}

/** Titles of active roles (newest-first preserved) — feeds the ISMS Manual 5.3. */
export function activeRoleTitles(
  rows: { roleTitle: string; status: string }[],
): string[] {
  return rows
    .filter((r) => isActiveRole(r.status))
    .map((r) => r.roleTitle.trim());
}
