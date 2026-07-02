/**
 * SEBI summary for the org-wide Audit Pack (PDF / scheduled email), SEBI-P6.5.
 * Returns null when the org isn't entitled to SEBI CSCRF, so the pack only
 * renders the section for SEBI REs. Reuses each register's pure summarizer.
 */

import { prisma } from "@/lib/prisma";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { getSebiCci, getSebiMeasuredCci } from "./assessment";
import { summarizeVapt } from "./vapt";
import { summarizeCyberAudits } from "./cyber-audit";
import { summarizeCciFilings, cciBand } from "./cci-filing";
import { summarizeSubmissions } from "./submissions";
import { summarizeSupplyChain } from "./supply-chain";
import { summarizeExceptions } from "./exceptions";
import { summarizeSocReviews } from "./soc-efficacy";

export type SebiPackSummary = {
  cciIndex: number | null;
  cciBand: string | null;
  vapt: { total: number; open: number; overdue: number; openCritical: number };
  cyberAudit: { total: number; open: number; overdue: number };
  submissions: { pending: number; overdue: number };
  supplyChain: { sbomCoveragePct: number; concentrationRisk: number };
  exceptions: { open: number; openHighRisk: number };
  soc: { latestEfficacy: number | null };
};

export async function getSebiPackSummary(
  orgId: string,
): Promise<SebiPackSummary | null> {
  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) return null;

  const now = new Date();
  const [
    measured,
    indicative,
    vapts,
    audits,
    filings,
    subs,
    supply,
    excepts,
    socs,
  ] = await Promise.all([
    getSebiMeasuredCci(orgId),
    getSebiCci(orgId),
    prisma.sebiVaptEngagement.findMany({ where: { orgId } }),
    prisma.sebiCyberAudit.findMany({ where: { orgId } }),
    prisma.sebiCciFiling.findMany({
      where: { orgId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.sebiSubmission.findMany({ where: { orgId } }),
    prisma.sebiSupplyChainEntry.findMany({ where: { orgId } }),
    prisma.sebiException.findMany({ where: { orgId } }),
    prisma.sebiSocEfficacyReview.findMany({
      where: { orgId },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  // Prefer the measured Annexure-K index; fall back to the indicative one.
  const cci = measured ?? indicative?.overall ?? null;

  const vapt = summarizeVapt(
    vapts.map((v) => ({
      status: v.status,
      completedAt: v.completedAt,
      reportSubmittedAt: v.reportSubmittedAt,
      revalidatedAt: v.revalidatedAt,
      open: {
        critical: v.openCritical,
        high: v.openHigh,
        medium: v.openMedium,
        low: v.openLow,
      },
    })),
    now,
  );
  const cyberAudit = summarizeCyberAudits(
    audits.map((a) => ({
      status: a.status,
      completedAt: a.completedAt,
      reportSubmittedAt: a.reportSubmittedAt,
      followOnAuditAt: a.followOnAuditAt,
      open: {
        critical: a.openCritical,
        high: a.openHigh,
        medium: a.openMedium,
        low: a.openLow,
      },
    })),
    now,
  );
  const filingSum = summarizeCciFilings(
    filings.map((f) => ({ status: f.status, indexValue: f.indexValue })),
  );
  const subSum = summarizeSubmissions(
    subs.map((s) => ({ status: s.status, dueAt: s.dueAt })),
    now,
  );
  const supplySum = summarizeSupplyChain(
    supply.map((e) => ({
      critical: e.critical,
      sbomObtained: e.sbomObtained,
      concentrationRisk: e.concentrationRisk,
    })),
  );
  const exSum = summarizeExceptions(
    excepts.map((e) => ({
      closed: e.closed,
      boardApproved: e.boardApproved,
      approvedTimeline: e.approvedTimeline,
      riskRating: e.riskRating,
    })),
    now,
  );
  const socSum = summarizeSocReviews(
    socs.map((s) => ({ status: s.status, efficacyPercent: s.efficacyPercent })),
  );

  // Headline index prefers a filed CCI, else the measured/indicative index.
  const headlineIndex = filingSum.latestIndex ?? cci?.index ?? null;

  return {
    cciIndex: headlineIndex,
    cciBand: headlineIndex !== null ? cciBand(headlineIndex).label : null,
    vapt: {
      total: vapt.total,
      open: vapt.open,
      overdue: vapt.overdue,
      openCritical: vapt.openCritical,
    },
    cyberAudit: {
      total: cyberAudit.total,
      open: cyberAudit.open,
      overdue: cyberAudit.overdue,
    },
    submissions: { pending: subSum.pending, overdue: subSum.overdue },
    supplyChain: {
      sbomCoveragePct: supplySum.sbomCoveragePct,
      concentrationRisk: supplySum.concentrationRisk,
    },
    exceptions: { open: exSum.open, openHighRisk: exSum.openHighRisk },
    soc: { latestEfficacy: socSum.latestEfficacy },
  };
}
