import { prisma } from "@/lib/prisma";
import { grantStats, currentConsents, type LedgerEntry } from "./ledger";
import { sourceBreakdown } from "./sources";
import {
  staleConsents,
  staleCountByPurpose,
  type VersionedEntry,
} from "./reconsent";

export type PurposeOverview = {
  id: string;
  name: string;
  description: string | null;
  noticeBody: string | null;
  noticeVersion: number;
  required: boolean;
  active: boolean;
  granted: number;
  withdrawn: number;
  rate: number;
  reconsentDue: number;
};

export type LedgerRow = {
  id: string;
  subjectRef: string;
  purpose: string;
  granted: boolean;
  source: string;
  createdAt: string;
};

export type ConsentOverview = {
  purposes: PurposeOverview[];
  recent: LedgerRow[];
  /** Subjects missing a granted consent on a required purpose. */
  requiredGaps: number;
  /** Grants given against a superseded notice version (re-consent due). */
  reconsentDue: number;
};

export async function getConsentOverview(
  orgId: string,
): Promise<ConsentOverview> {
  const [purposes, entries] = await Promise.all([
    prisma.consentPurposeDef.findMany({
      where: { orgId },
      orderBy: { createdAt: "asc" },
    }),
    prisma.consentEntry.findMany({
      where: { orgId },
      orderBy: { createdAt: "desc" },
      include: { purpose: { select: { name: true } } },
    }),
  ]);

  const ledger: LedgerEntry[] = entries.map((e) => ({
    subjectRef: e.subjectRef,
    purposeId: e.purposeId,
    granted: e.granted,
    createdAt: e.createdAt,
  }));

  // Re-consent: grants against a superseded notice version.
  const versionMap = new Map(purposes.map((p) => [p.id, p.noticeVersion]));
  const versioned: VersionedEntry[] = entries.map((e) => ({
    subjectRef: e.subjectRef,
    purposeId: e.purposeId,
    granted: e.granted,
    noticeVersion: e.noticeVersion,
    createdAt: e.createdAt,
  }));
  const stale = staleConsents(versioned, versionMap);
  const staleByPurpose = staleCountByPurpose(stale);

  const purposeOverviews: PurposeOverview[] = purposes.map((p) => {
    const s = grantStats(ledger, p.id);
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      noticeBody: p.noticeBody,
      noticeVersion: p.noticeVersion,
      required: p.required,
      active: p.active,
      reconsentDue: staleByPurpose.get(p.id) ?? 0,
      ...s,
    };
  });

  // Required-purpose gaps: current consents that are withdrawn on a required purpose.
  const requiredIds = new Set(
    purposes.filter((p) => p.required && p.active).map((p) => p.id),
  );
  const requiredGaps = currentConsents(ledger).filter(
    (c) => requiredIds.has(c.purposeId) && !c.granted,
  ).length;

  const recent: LedgerRow[] = entries.slice(0, 20).map((e) => ({
    id: e.id,
    subjectRef: e.subjectRef,
    purpose: e.purpose.name,
    granted: e.granted,
    source: e.source,
    createdAt: e.createdAt.toISOString().slice(0, 10),
  }));

  return {
    purposes: purposeOverviews,
    recent,
    requiredGaps,
    reconsentDue: stale.length,
  };
}

/** Consent capture broken down by collection channel/source (EN-8). */
export async function getConsentSources(orgId: string) {
  const entries = await prisma.consentEntry.findMany({
    where: { orgId },
    select: { source: true, granted: true },
  });
  return sourceBreakdown(entries);
}

/**
 * Count of consent gaps for program integration: withdrawn required consents
 * plus grants on a superseded notice version (re-consent due), across all
 * active purposes.
 */
export async function getConsentGapCount(orgId: string): Promise<number> {
  const purposes = await prisma.consentPurposeDef.findMany({
    where: { orgId, active: true },
    select: { id: true, required: true, noticeVersion: true },
  });
  if (purposes.length === 0) return 0;
  const requiredIds = new Set(
    purposes.filter((p) => p.required).map((p) => p.id),
  );
  const versionMap = new Map(purposes.map((p) => [p.id, p.noticeVersion]));

  const entries = await prisma.consentEntry.findMany({
    where: { orgId, purposeId: { in: purposes.map((p) => p.id) } },
    select: {
      subjectRef: true,
      purposeId: true,
      granted: true,
      noticeVersion: true,
      createdAt: true,
    },
  });

  const requiredWithdrawn = currentConsents(entries).filter(
    (c) => requiredIds.has(c.purposeId) && !c.granted,
  ).length;
  const stale = staleConsents(entries, versionMap).length;
  return requiredWithdrawn + stale;
}
