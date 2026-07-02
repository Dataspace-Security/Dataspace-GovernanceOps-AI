import { prisma } from "@/lib/prisma";
import {
  childrenReadiness,
  guardianConsentTally,
  type ChildrenReadiness,
  type GuardianConsentStatus,
  type GuardianConsentTally,
  type GuardianVerifyMethod,
} from "./children";

export type ChildrenConfigRow = {
  ageVerificationMethod: GuardianVerifyMethod;
  trackingRestricted: boolean;
  targetedAdsRestricted: boolean;
  detrimentAssessed: boolean;
  notes: string | null;
  publicToken: string | null;
  publicEnabled: boolean;
};

export type GuardianConsentRow = {
  id: string;
  childRef: string;
  childName: string | null;
  guardianName: string | null;
  guardianEmail: string | null;
  relationship: string | null;
  purpose: string | null;
  method: GuardianVerifyMethod;
  status: GuardianConsentStatus;
  source: string;
  verifiedAt: string | null;
  createdAt: string;
};

const isoDay = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

export async function getChildrenConfig(
  orgId: string,
): Promise<ChildrenConfigRow | null> {
  const c = await prisma.childrenConfig.findUnique({ where: { orgId } });
  if (!c) return null;
  return {
    ageVerificationMethod: c.ageVerificationMethod,
    trackingRestricted: c.trackingRestricted,
    targetedAdsRestricted: c.targetedAdsRestricted,
    detrimentAssessed: c.detrimentAssessed,
    notes: c.notes,
    publicToken: c.publicToken,
    publicEnabled: c.publicEnabled,
  };
}

export async function getGuardianConsents(
  orgId: string,
): Promise<GuardianConsentRow[]> {
  const rows = await prisma.guardianConsent.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((g) => ({
    id: g.id,
    childRef: g.childRef,
    childName: g.childName,
    guardianName: g.guardianName,
    guardianEmail: g.guardianEmail,
    relationship: g.relationship,
    purpose: g.purpose,
    method: g.method,
    status: g.status,
    source: g.source,
    verifiedAt: isoDay(g.verifiedAt),
    createdAt: isoDay(g.createdAt)!,
  }));
}

/** Counts + readiness for the dashboard/audit-pack/readiness banner. */
export async function getChildrenSummary(orgId: string): Promise<{
  config: ChildrenConfigRow | null;
  tally: GuardianConsentTally;
  readiness: ChildrenReadiness;
}> {
  const [config, statuses] = await Promise.all([
    getChildrenConfig(orgId),
    prisma.guardianConsent.findMany({
      where: { orgId },
      select: { status: true },
    }),
  ]);
  const tally = guardianConsentTally(statuses);
  const readiness = childrenReadiness(config, tally.verified);
  return { config, tally, readiness };
}

/** Resolve an org by its public age-gate token (enabled only). */
export async function getOrgByChildrenToken(
  token: string,
): Promise<{ orgId: string; orgName: string } | null> {
  const cfg = await prisma.childrenConfig.findUnique({
    where: { publicToken: token },
  });
  if (!cfg || !cfg.publicEnabled) return null;
  const org = await prisma.organization.findUnique({
    where: { id: cfg.orgId },
    select: { name: true },
  });
  return { orgId: cfg.orgId, orgName: org?.name ?? "the organisation" };
}
