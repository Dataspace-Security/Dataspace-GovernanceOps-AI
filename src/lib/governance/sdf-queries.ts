import { prisma } from "@/lib/prisma";
import { governanceContactStatus } from "./contacts";
import {
  withinCadence,
  nextDue,
  cadenceState,
  sdfReadiness,
  dataAuditTally,
  type CadenceInfo,
  type DataAuditStatus,
  type DataAuditTally,
  type SdfReadiness,
} from "./sdf";

export type SdfConfigRow = {
  classified: boolean;
  dpiaCadenceDays: number;
  auditCadenceDays: number;
  notes: string | null;
};

export type DataAuditRow = {
  id: string;
  auditor: string;
  scope: string | null;
  status: DataAuditStatus;
  periodStart: string | null;
  periodEnd: string | null;
  conductedAt: string | null;
  findings: number | null;
  reportRef: string | null;
  createdAt: string;
};

const isoDay = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

const DEFAULTS: SdfConfigRow = {
  classified: false,
  dpiaCadenceDays: 365,
  auditCadenceDays: 365,
  notes: null,
};

export async function getSdfConfig(orgId: string): Promise<SdfConfigRow> {
  const c = await prisma.sdfConfig.findUnique({ where: { orgId } });
  if (!c) return DEFAULTS;
  return {
    classified: c.classified,
    dpiaCadenceDays: c.dpiaCadenceDays,
    auditCadenceDays: c.auditCadenceDays,
    notes: c.notes,
  };
}

export async function getDataAudits(orgId: string): Promise<DataAuditRow[]> {
  const rows = await prisma.dataAudit.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((a) => ({
    id: a.id,
    auditor: a.auditor,
    scope: a.scope,
    status: a.status,
    periodStart: isoDay(a.periodStart),
    periodEnd: isoDay(a.periodEnd),
    conductedAt: isoDay(a.conductedAt),
    findings: a.findings,
    reportRef: a.reportRef,
    createdAt: isoDay(a.createdAt)!,
  }));
}

export type SdfSummary = {
  config: SdfConfigRow;
  audits: DataAuditTally;
  readiness: SdfReadiness;
  lastDpiaAt: string | null;
  lastAuditAt: string | null;
  nextDpiaDue: string | null;
  nextAuditDue: string | null;
};

/**
 * Roll up the §10 posture for an org as of `now`. The four duties are derived:
 * DPO from the §8 published contact, the independent auditor + periodic audit
 * from the data-audit register, and the periodic DPIA from the latest DPIA.
 */
export async function getSdfSummary(
  orgId: string,
  now: Date = new Date(),
): Promise<SdfSummary> {
  const [config, contactRows, audits, latestDpia, latestCompletedAudit] =
    await Promise.all([
      getSdfConfig(orgId),
      prisma.governanceContact.findMany({
        where: { orgId },
        select: { role: true, name: true, email: true, published: true },
      }),
      prisma.dataAudit.findMany({ where: { orgId }, select: { status: true } }),
      prisma.dpia.findFirst({
        where: { orgId },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      }),
      prisma.dataAudit.findFirst({
        where: { orgId, status: "completed", conductedAt: { not: null } },
        orderBy: { conductedAt: "desc" },
        select: { conductedAt: true },
      }),
    ]);

  const dpoAppointed = governanceContactStatus(contactRows).dpoDesignated;
  const independentAuditor = audits.length > 0;
  const lastDpiaAt = latestDpia?.createdAt ?? null;
  const lastAuditAt = latestCompletedAudit?.conductedAt ?? null;

  const readiness = sdfReadiness({
    dpoAppointed,
    independentAuditor,
    periodicDpiaCurrent: withinCadence(lastDpiaAt, config.dpiaCadenceDays, now),
    periodicAuditCurrent: withinCadence(
      lastAuditAt,
      config.auditCadenceDays,
      now,
    ),
  });

  return {
    config,
    audits: dataAuditTally(audits),
    readiness,
    lastDpiaAt: isoDay(lastDpiaAt),
    lastAuditAt: isoDay(lastAuditAt),
    nextDpiaDue: isoDay(nextDue(lastDpiaAt, config.dpiaCadenceDays)),
    nextAuditDue: isoDay(nextDue(lastAuditAt, config.auditCadenceDays)),
  };
}

export type SdfCadenceInfo = CadenceInfo & {
  lastAt: string | null;
  nextDue: string | null;
};

export type SdfCadenceStatus = {
  /** Only classified SDFs are subject to periodic-obligation enforcement. */
  enforced: boolean;
  dpia: SdfCadenceInfo;
  audit: SdfCadenceInfo;
  /** A lapsed (past-cadence) obligation — drives program-health escalation. */
  dpiaOverdue: boolean;
  auditOverdue: boolean;
  anyOverdue: boolean;
};

/**
 * S47-1 — the ENFORCEMENT view of the two §10(2)(b)(c) periodic obligations.
 * Only orgs classified as SDFs are enforced; a lapsed cadence (`overdue`) feeds
 * program-health + the Action Center so the duty is driven, not just assessed.
 */
export async function getSdfCadenceStatus(
  orgId: string,
  now: Date = new Date(),
): Promise<SdfCadenceStatus> {
  const [config, latestDpia, latestCompletedAudit] = await Promise.all([
    getSdfConfig(orgId),
    prisma.dpia.findFirst({
      where: { orgId },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
    prisma.dataAudit.findFirst({
      where: { orgId, status: "completed", conductedAt: { not: null } },
      orderBy: { conductedAt: "desc" },
      select: { conductedAt: true },
    }),
  ]);

  const enforced = config.classified;
  const lastDpiaAt = latestDpia?.createdAt ?? null;
  const lastAuditAt = latestCompletedAudit?.conductedAt ?? null;
  const dpia = cadenceState(lastDpiaAt, config.dpiaCadenceDays, now);
  const audit = cadenceState(lastAuditAt, config.auditCadenceDays, now);
  const dpiaOverdue = enforced && dpia.state === "overdue";
  const auditOverdue = enforced && audit.state === "overdue";

  return {
    enforced,
    dpia: {
      ...dpia,
      lastAt: isoDay(lastDpiaAt),
      nextDue: isoDay(nextDue(lastDpiaAt, config.dpiaCadenceDays)),
    },
    audit: {
      ...audit,
      lastAt: isoDay(lastAuditAt),
      nextDue: isoDay(nextDue(lastAuditAt, config.auditCadenceDays)),
    },
    dpiaOverdue,
    auditOverdue,
    anyOverdue: dpiaOverdue || auditOverdue,
  };
}
