import type { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getGovernanceHub, type HubState } from "@/lib/governance/hub";
import { getTrustScoreForOrg } from "@/lib/program/trust-score";
import { getDsrCounts } from "@/lib/dsr/queries";
import { getIncidentCounts } from "@/lib/incident/queries";

/**
 * Sprint 30 — consultant portfolio rollup. Composes each client's governance
 * hub (S29) + Trust Score into one cockpit. Isolation is structural: a
 * consultant only ever aggregates orgs they're engaged on (Super-Admins see
 * all), via the same ClientEngagement resolution the rest of the portal uses.
 */

export type PortfolioRow = {
  clientOrgId: string;
  clientName: string;
  state: HubState;
  attentionCount: number;
  trustScore: number;
  dprOverdue: number;
  incidentsOverdue: number;
};

export type PortfolioSummary = {
  clients: number;
  clientsAtRisk: number;
  totalAttention: number;
  avgTrustScore: number;
};

const STATE_RANK: Record<HubState, number> = {
  critical: 2,
  attention: 1,
  ok: 0,
};

/** Pure portfolio aggregate over the per-client rows. */
export function summarizePortfolio(rows: PortfolioRow[]): PortfolioSummary {
  const clientsAtRisk = rows.filter((r) => r.state !== "ok").length;
  const totalAttention = rows.reduce((s, r) => s + r.attentionCount, 0);
  const avgTrustScore = rows.length
    ? Math.round(rows.reduce((s, r) => s + r.trustScore, 0) / rows.length)
    : 0;
  return {
    clients: rows.length,
    clientsAtRisk,
    totalAttention,
    avgTrustScore,
  };
}

/** Sort attention-first: critical → attention → ok, then by attention count. */
export function sortPortfolio(rows: PortfolioRow[]): PortfolioRow[] {
  return [...rows].sort(
    (a, b) =>
      STATE_RANK[b.state] - STATE_RANK[a.state] ||
      b.attentionCount - a.attentionCount ||
      a.clientName.localeCompare(b.clientName),
  );
}

export async function getConsultantPortfolio(
  consultantUserId: string,
  role: Role,
): Promise<{ rows: PortfolioRow[]; summary: PortfolioSummary }> {
  const engagements =
    role === "SUPER_ADMIN"
      ? await prisma.clientEngagement.findMany({
          where: { status: "active" },
          include: { clientOrg: { select: { id: true, name: true } } },
        })
      : await prisma.clientEngagement.findMany({
          where: { consultantUserId, status: "active" },
          include: { clientOrg: { select: { id: true, name: true } } },
        });

  const rows = await Promise.all(
    engagements.map(async (e) => {
      const orgId = e.clientOrgId;
      const [hub, trust, dsr, incident] = await Promise.all([
        getGovernanceHub(orgId),
        getTrustScoreForOrg(orgId),
        getDsrCounts(orgId),
        getIncidentCounts(orgId),
      ]);
      return {
        clientOrgId: orgId,
        clientName: e.clientOrg.name,
        state: hub.summary.state,
        attentionCount: hub.summary.attentionCount,
        trustScore: trust.score,
        dprOverdue: dsr.overdue,
        incidentsOverdue: incident.overdue,
      } satisfies PortfolioRow;
    }),
  );

  return { rows: sortPortfolio(rows), summary: summarizePortfolio(rows) };
}
