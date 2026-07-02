import { prisma } from "@/lib/prisma";
import { getControlHealth } from "@/lib/program/queries";
import { getDsrCounts } from "@/lib/dsr/queries";
import { getConsentGapCount } from "@/lib/consent/queries";
import { getIncidentCounts } from "@/lib/incident/queries";
import { getDpaGapCount } from "@/lib/processor/queries";
import { getDpiaCounts } from "@/lib/dpia/queries";
import { getRegWatchAlert } from "@/lib/compliance/regwatch";
import { getDataStoreCounts } from "@/lib/governance/data-store-queries";
import { getPersonnelStats } from "@/lib/governance/personnel-queries";
import { getGroupEstate } from "@/lib/group/estate";

/**
 * Sprint 29 — Governance hub. Composes the operational module counts every
 * prior sprint already exposes into status cards + one readiness rollup.
 * No new data; the rollup logic is pure (summarizeHub) for testing.
 */

export type HubState = "ok" | "attention" | "critical";

export type HubModule = {
  key: string;
  label: string;
  href: string;
  state: HubState;
  metric: string;
};

export type HubSummary = { state: HubState; attentionCount: number };

/** Pure: overall readiness + how many modules need attention. */
export function summarizeHub(modules: HubModule[]): HubSummary {
  const attentionCount = modules.filter((m) => m.state !== "ok").length;
  const state: HubState = modules.some((m) => m.state === "critical")
    ? "critical"
    : modules.some((m) => m.state === "attention")
      ? "attention"
      : "ok";
  return { state, attentionCount };
}

export type GovernanceHub = { modules: HubModule[]; summary: HubSummary };

export async function getGovernanceHub(orgId: string): Promise<GovernanceHub> {
  const [
    health,
    dsr,
    incident,
    consentGaps,
    dpaGaps,
    dpia,
    reg,
    evidenceCount,
    dataStores,
    personnel,
  ] = await Promise.all([
    getControlHealth(orgId),
    getDsrCounts(orgId),
    getIncidentCounts(orgId),
    getConsentGapCount(orgId),
    getDpaGapCount(orgId),
    getDpiaCounts(orgId),
    getRegWatchAlert(orgId),
    prisma.evidence.count({
      where: { item: { assessment: { orgId } } },
    }),
    getDataStoreCounts(orgId),
    getPersonnelStats(orgId),
  ]);

  const critical = health.filter((c) => c.status === "critical").length;
  const warning = health.filter((c) => c.status === "warning").length;

  const modules: HubModule[] = [
    {
      key: "monitoring",
      label: "Continuous Monitoring",
      href: "/governance/monitoring",
      state: critical > 0 ? "critical" : warning > 0 ? "attention" : "ok",
      metric:
        critical + warning === 0
          ? "All controls healthy"
          : `${critical} critical · ${warning} warning`,
    },
    {
      key: "evidence",
      label: "Evidence Hub",
      href: "/governance/evidence",
      state: "ok",
      metric: `${evidenceCount} item${evidenceCount === 1 ? "" : "s"}`,
    },
    {
      key: "dpr",
      label: "Data Principal Requests",
      href: "/governance/dpr",
      state: dsr.overdue > 0 ? "critical" : dsr.open > 0 ? "attention" : "ok",
      metric:
        dsr.open === 0
          ? "No open requests"
          : `${dsr.open} open · ${dsr.overdue} overdue`,
    },
    {
      key: "incidents",
      label: "Breach & Incidents",
      href: "/governance/incidents",
      state:
        incident.overdue > 0
          ? "critical"
          : incident.open > 0
            ? "attention"
            : "ok",
      metric:
        incident.open === 0
          ? "No open incidents"
          : `${incident.open} open · ${incident.overdue} overdue`,
    },
    {
      key: "consent",
      label: "Consent",
      href: "/governance/consent",
      state: consentGaps > 0 ? "attention" : "ok",
      metric:
        consentGaps === 0
          ? "No consent gaps"
          : `${consentGaps} required-consent gap${consentGaps === 1 ? "" : "s"}`,
    },
    {
      key: "processors",
      label: "Processors & DPAs",
      href: "/governance/processors",
      state: dpaGaps > 0 ? "attention" : "ok",
      metric:
        dpaGaps === 0
          ? "All DPAs in order"
          : `${dpaGaps} DPA${dpaGaps === 1 ? "" : "s"} need attention`,
    },
    {
      key: "dpia",
      label: "Impact Assessments",
      href: "/governance/dpia",
      state:
        dpia.highResidual > 0
          ? "critical"
          : dpia.inReview > 0
            ? "attention"
            : "ok",
      metric:
        dpia.highResidual > 0
          ? `${dpia.highResidual} high-risk DPIA${dpia.highResidual === 1 ? "" : "s"}`
          : dpia.inReview > 0
            ? `${dpia.inReview} in review`
            : "No high-risk DPIAs",
    },
    {
      key: "data-stores",
      label: "Data Stores",
      href: "/governance/data-stores",
      state:
        dataStores.highRisk > 0
          ? "critical"
          : dataStores.crossBorder > 0 || dataStores.unencrypted > 0
            ? "attention"
            : "ok",
      metric:
        dataStores.total === 0
          ? "No data stores mapped"
          : `${dataStores.total} store${dataStores.total === 1 ? "" : "s"} · ${dataStores.crossBorder} cross-border · ${dataStores.unencrypted} unencrypted`,
    },
    {
      key: "personnel",
      label: "Personnel",
      href: "/governance/personnel",
      state:
        personnel.staleAccess > 0
          ? "critical"
          : personnel.total > 0 && personnel.coverage < 100
            ? "attention"
            : "ok",
      metric:
        personnel.total === 0
          ? "No personnel mapped"
          : `${personnel.active} active · ${personnel.coverage}% trained${personnel.staleAccess > 0 ? ` · ${personnel.staleAccess} stale access` : ""}`,
    },
    {
      key: "regwatch",
      label: "Regulatory Watch",
      href: "/governance/regulatory",
      state: reg.newSinceLastAssessment > 0 ? "attention" : "ok",
      metric:
        reg.newSinceLastAssessment === 0
          ? "Up to date"
          : `${reg.newSinceLastAssessment} new update${reg.newSinceLastAssessment === 1 ? "" : "s"}`,
    },
  ];

  // Retail estate (EN-7) + group oversight (Option B) reads are independent of
  // each other and of the block above — run them concurrently.
  const [storeCount, estate] = await Promise.all([
    prisma.storeLocation.count({ where: { orgId } }),
    getGroupEstate(orgId),
  ]);
  // Only surface the regions tile when the org actually has store/franchise
  // locations mapped, so it stays out of non-retail hubs.
  if (storeCount > 0) {
    modules.push({
      key: "regions",
      label: "Region Compliance",
      href: "/governance/regions",
      state: "ok",
      metric: `${storeCount} location${storeCount === 1 ? "" : "s"}`,
    });
  }

  // Group oversight (Option B): when this org runs a franchise group, reflect
  // the estate's posture into HQ's own hub so it counts toward attention.
  if (estate) {
    modules.push({
      key: "group",
      label: "Franchise Oversight",
      href: "/group",
      state: estate.status,
      metric:
        estate.entities === 0
          ? "No entities yet"
          : `${estate.entities} entit${estate.entities === 1 ? "y" : "ies"} · ${estate.reason}`,
    });
  }

  return { modules, summary: summarizeHub(modules) };
}
