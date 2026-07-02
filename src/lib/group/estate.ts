import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { managedEntityCap } from "@/lib/group/entitlement";
import { grantsPaidPlan } from "@/lib/billing-status";
import { OPEN_STATUSES as DSR_OPEN } from "@/lib/dsr/queries";
import { OPEN_STATUSES as INCIDENT_OPEN } from "@/lib/incident/queries";
import { boardDeadline, clockStatus } from "@/lib/incident/clock";

/**
 * Option B "sync to HQ" — an ORG-scoped rollup of the brand's franchise estate
 * (Group oversight reflected into the main organisation's own surfaces). Unlike
 * getGroupPortfolio (user/engagement-scoped, full per-franchise hub), this is a
 * LIGHTWEIGHT aggregate: a fixed handful of count queries regardless of how many
 * franchises there are, so it's cheap enough to sit on the dashboard, governance
 * hub, trust score and board. Resolves the estate from engagements held by ANY
 * user in the brand org — i.e. the brand's franchises, not one DPO's.
 */

export type GroupEstate = {
  cap: number;
  entities: number;
  /** Distinct franchises with any overdue item (DSR or breach). */
  atRisk: number;
  dprOverdueOrgs: number;
  breachOverdueOrgs: number;
  /** Franchises with an active brand-billed subscription. */
  covered: number;
  uncovered: number;
  status: "ok" | "attention" | "critical";
  reason: string;
};

/** Pure oversight status from the estate counts — unit-testable in isolation. */
export function groupOversightStatus(e: {
  entities: number;
  atRisk: number;
  breachOverdueOrgs: number;
  uncovered: number;
}): { status: GroupEstate["status"]; reason: string } {
  if (e.entities === 0) {
    return { status: "ok", reason: "No franchise entities yet" };
  }
  if (e.breachOverdueOrgs > 0) {
    return {
      status: "critical",
      reason: `${e.breachOverdueOrgs} franchise${e.breachOverdueOrgs === 1 ? "" : "s"} with an overdue breach notification`,
    };
  }
  if (e.atRisk > 0 || e.uncovered > 0) {
    const parts: string[] = [];
    if (e.atRisk > 0) parts.push(`${e.atRisk} at risk`);
    if (e.uncovered > 0) parts.push(`${e.uncovered} unprovisioned`);
    return { status: "attention", reason: parts.join(" · ") };
  }
  return {
    status: "ok",
    reason: `All ${e.entities} franchise entities in good standing`,
  };
}

/**
 * Resolve the brand org's franchise-estate posture, or null when the org has no
 * group oversight entitlement (so callers can cheaply skip the whole feature).
 */
// Request-deduped (called per org by both getGovernanceHub and getTrustScoreForOrg).
export const getGroupEstate = cache(getGroupEstateImpl);

async function getGroupEstateImpl(
  brandOrgId: string,
): Promise<GroupEstate | null> {
  const cap = await managedEntityCap(brandOrgId);
  if (cap <= 0) return null;

  const engagements = await prisma.clientEngagement.findMany({
    where: { status: "active", consultant: { orgId: brandOrgId } },
    select: { clientOrgId: true },
  });
  const ids = [...new Set(engagements.map((e) => e.clientOrgId))];

  if (ids.length === 0) {
    return {
      cap,
      entities: 0,
      atRisk: 0,
      dprOverdueOrgs: 0,
      breachOverdueOrgs: 0,
      covered: 0,
      uncovered: 0,
      ...groupOversightStatus({
        entities: 0,
        atRisk: 0,
        breachOverdueOrgs: 0,
        uncovered: 0,
      }),
    };
  }

  const now = new Date();
  const [dsrGroups, incidents, subs] = await Promise.all([
    prisma.dsrRequest.groupBy({
      by: ["orgId"],
      where: {
        orgId: { in: ids },
        status: { in: [...DSR_OPEN] },
        slaDueAt: { lt: now },
      },
    }),
    prisma.incident.findMany({
      where: { orgId: { in: ids }, status: { in: [...INCIDENT_OPEN] } },
      select: { orgId: true, discoveredAt: true, boardNotifiedAt: true },
    }),
    prisma.subscription.findMany({
      where: { orgId: { in: ids } },
      select: { orgId: true, status: true },
    }),
  ]);

  const dprOrgs = new Set(dsrGroups.map((g) => g.orgId));
  const breachOrgs = new Set<string>();
  for (const i of incidents) {
    if (
      clockStatus(boardDeadline(i.discoveredAt), now, i.boardNotifiedAt) ===
      "overdue"
    ) {
      breachOrgs.add(i.orgId);
    }
  }
  const covered = new Set(
    subs.filter((s) => grantsPaidPlan(s.status)).map((s) => s.orgId),
  ).size;
  const atRisk = new Set([...dprOrgs, ...breachOrgs]).size;
  const uncovered = ids.length - covered;

  return {
    cap,
    entities: ids.length,
    atRisk,
    dprOverdueOrgs: dprOrgs.size,
    breachOverdueOrgs: breachOrgs.size,
    covered,
    uncovered,
    ...groupOversightStatus({
      entities: ids.length,
      atRisk,
      breachOverdueOrgs: breachOrgs.size,
      uncovered,
    }),
  };
}
