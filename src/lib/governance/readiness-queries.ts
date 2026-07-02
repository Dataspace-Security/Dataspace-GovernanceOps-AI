import { prisma } from "@/lib/prisma";
import { getDpaGapCount } from "@/lib/processor/queries";
import { getIncidentCounts } from "@/lib/incident/queries";
import { governanceContactStatus } from "./contacts";
import { childrenReadiness } from "./children";
import { getSdfSummary } from "./sdf-queries";
import { getCrossBorderSummary } from "./cross-border-queries";
import { getPrivacyNoticeSummary } from "./privacy-notice-queries";
import {
  dpdpObligations,
  summarizeReadiness,
  type DpdpObligation,
  type ReadinessSummary,
} from "./dpdp-readiness";

/**
 * Gather the org's DPDP mandatory-duty readiness (GOV-8). Org-scoped; reads only
 * existing data. Duties whose feature isn't built yet (DPO §8, grievance §13,
 * nomination §14) resolve to "not configured" until their sprints land.
 */
export async function getDpdpReadiness(
  orgId: string,
): Promise<{ obligations: DpdpObligation[]; summary: ReadinessSummary }> {
  const [
    noticeCount,
    consentCount,
    vendorCount,
    dpaGaps,
    retentionCount,
    incident,
    profile,
    dsrShareEnabled,
    contactRows,
    nomineeCount,
    childrenConfig,
    childrenVerified,
    sdfSummary,
    crossBorderSummary,
    privacyNoticeSummary,
  ] = await Promise.all([
    // `not: ""` also excludes NULL in Postgres, so this counts only purposes
    // with a real (non-empty) notice body.
    prisma.consentPurposeDef.count({
      where: { orgId, noticeBody: { not: "" } },
    }),
    prisma.consentPurposeDef.count({ where: { orgId } }),
    prisma.vendor.count({ where: { orgId } }),
    getDpaGapCount(orgId),
    prisma.retentionPolicy.count({ where: { orgId } }),
    getIncidentCounts(orgId),
    prisma.companyProfile.findFirst({
      where: { orgId },
      select: { processesChildren: true, likelySDF: true, crossBorder: true },
    }),
    prisma.dsrShare.count({ where: { orgId, enabled: true } }),
    prisma.governanceContact.findMany({
      where: { orgId },
      select: { role: true, name: true, email: true, published: true },
    }),
    prisma.nominee.count({ where: { orgId } }),
    prisma.childrenConfig.findUnique({ where: { orgId } }),
    prisma.guardianConsent.count({ where: { orgId, status: "verified" } }),
    getSdfSummary(orgId),
    getCrossBorderSummary(orgId),
    getPrivacyNoticeSummary(orgId),
  ]);

  const contacts = governanceContactStatus(contactRows);
  // §9 is "configured" when the attestations + a verifiable-consent flow exist.
  const childrensConfigured = childrenReadiness(
    childrenConfig,
    childrenVerified,
  ).configured;

  const obligations = dpdpObligations({
    // §5 is satisfied by a published itemised privacy notice; the legacy
    // consent-purpose notice body still counts as a fallback signal.
    noticePublished:
      privacyNoticeSummary.readiness.configured || noticeCount > 0,
    consentConfigured: consentCount > 0,
    processorsTracked: vendorCount > 0,
    dpaGaps,
    retentionConfigured: retentionCount > 0,
    breachOverdue: incident.overdue,
    // The org's public DPR intake link is actually enabled (DsrShare.enabled),
    // not just "the feature exists".
    dsrIntakeLive: dsrShareEnabled > 0,
    dpoDesignated: contacts.dpoDesignated, // §8 published DPO/contact
    grievanceOfficer: contacts.grievanceConfigured, // §13 grievance officer
    nominationOffered: nomineeCount > 0, // §14 nominee register in use
    processesChildren: profile?.processesChildren ?? false,
    childrensConfigured,
    likelySDF: profile?.likelySDF ?? false,
    sdfConfigured: sdfSummary.readiness.configured,
    crossBorder: profile?.crossBorder ?? false,
    // §16 is "configured" when the transfer register is complete: every active
    // transfer has a legal basis and none goes to a restricted destination.
    crossBorderConfigured: crossBorderSummary.readiness.configured,
  });

  return { obligations, summary: summarizeReadiness(obligations) };
}
