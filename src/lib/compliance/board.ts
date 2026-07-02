import { prisma } from "@/lib/prisma";
import { getDashboardData } from "./dashboard";
import { getRegWatchAlert } from "./regwatch";
import { getGroupEstate } from "@/lib/group/estate";
import type { JourneyStep } from "@/components/ui";

export type BoardRisk = {
  control: string;
  rating: "high" | "med" | "low";
  penalty: string | null;
};

export type BoardSummary = {
  company: string;
  readiness: number;
  maturityLabel: string;
  trend: { date: string; value: number }[];
  frameworks: { key: string; name: string; score: number }[];
  statusMix: {
    implemented: number;
    partial: number;
    notImplemented: number;
    na: number;
  };
  topRisks: BoardRisk[];
  regulatory: { impactedControls: number; newSinceLastAssessment: number };
  /** Franchise group oversight (Option B); null when the org runs no group. */
  franchiseOversight: {
    entities: number;
    atRisk: number;
    status: "ok" | "attention" | "critical";
    reason: string;
  } | null;
  journey: JourneyStep[];
  hasData: boolean;
};

function maturityLabel(score: number): string {
  if (score < 20) return "L1 · Ad hoc";
  if (score < 40) return "L2 · Developing";
  if (score < 60) return "L3 · Managed";
  if (score < 80) return "L4 · Measured";
  return "L5 · Optimized";
}

/**
 * Board-ready, org-wide rollup for the Executive Portal. Reuses the dashboard
 * data layer (readiness/trend/frameworks/journey) and adds a control status mix,
 * top risks (worst-case penalty band, conservative) and regulatory exposure.
 */
export async function getOrgBoardSummary(
  orgId: string,
  framework: string = "all",
): Promise<BoardSummary> {
  const dash = await getDashboardData(orgId, framework);

  const [latest, org] = await Promise.all([
    prisma.assessment.findFirst({
      where: { orgId, frameworkIds: { has: "dpdp" } },
      orderBy: { createdAt: "desc" },
      select: { id: true, companyProfile: { select: { name: true } } },
    }),
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true },
    }),
  ]);

  const items = latest
    ? await prisma.assessmentItem.findMany({
        where: { assessmentId: latest.id, applicable: true },
        select: {
          status: true,
          control: {
            select: {
              title: true,
              riskWeight: true,
              mappings: { select: { penaltyExposure: true } },
            },
          },
        },
      })
    : [];

  const statusMix = {
    implemented: items.filter((i) => i.status === "implemented").length,
    partial: items.filter((i) => i.status === "partial").length,
    notImplemented: items.filter((i) => i.status === "not_implemented").length,
    na: items.filter((i) => i.status === "na").length,
  };

  // A control can have several questions, so multiple AssessmentItems can share
  // the same control. "Top risks" lists distinct controls — dedupe by title,
  // keeping the highest-weight occurrence (items are sorted by weight first).
  const seenRiskControls = new Set<string>();
  const topRisks: BoardRisk[] = items
    .filter((i) => i.status === "not_implemented" || i.status === "partial")
    .sort((a, b) => b.control.riskWeight - a.control.riskWeight)
    .filter((i) => {
      if (seenRiskControls.has(i.control.title)) return false;
      seenRiskControls.add(i.control.title);
      return true;
    })
    .slice(0, 5)
    .map((i) => ({
      control: i.control.title,
      rating:
        i.control.riskWeight >= 4
          ? "high"
          : i.control.riskWeight >= 2
            ? "med"
            : "low",
      penalty:
        i.control.mappings.find((m) => m.penaltyExposure)?.penaltyExposure ??
        null,
    }));

  const regulatory = await getRegWatchAlert(orgId).catch(() => ({
    impactedControlCount: 0,
    newSinceLastAssessment: 0,
  }));

  const estate = await getGroupEstate(orgId).catch(() => null);

  return {
    company: latest?.companyProfile.name ?? org?.name ?? "Your organisation",
    readiness: dash.kpis.readiness,
    maturityLabel: maturityLabel(dash.kpis.readiness),
    trend: dash.trend,
    frameworks: dash.frameworks,
    statusMix,
    topRisks,
    regulatory: {
      impactedControls: regulatory.impactedControlCount,
      newSinceLastAssessment: regulatory.newSinceLastAssessment,
    },
    franchiseOversight: estate
      ? {
          entities: estate.entities,
          atRisk: estate.atRisk,
          status: estate.status,
          reason: estate.reason,
        }
      : null,
    journey: dash.journey,
    hasData: dash.hasAssessment,
  };
}
