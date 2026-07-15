import { prisma } from "@/lib/prisma";
import { dpaStatus } from "@/lib/processor/dpa";
import { summarizeDpia } from "@/lib/dpia/risk";
import { getDataStores } from "@/lib/governance/data-store-queries";
import { getPersonnel } from "@/lib/governance/personnel-queries";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { SEBI_CSCRF_STANDARDS } from "../../../prisma/seed-data/sebi-cscrf-catalog";
import { findLatestSebiAssessment } from "@/lib/sebi/assessment";
import {
  SEBI_OBLIGATIONS,
  computeNextDue,
  dueStatus,
} from "@/lib/sebi/obligations";
import { reviewInputCompleteness } from "@/lib/iso/review";
import { obligationTypeLabel } from "@/lib/iso/obligations";
import {
  ISO_27001_ANNEX_A,
  ISO_THEME,
} from "../../../prisma/seed-data/iso-27001-catalog";
import { evidenceFreshness } from "@/lib/iso/control-file";
import { sourceLabel } from "@/lib/iso/evidence-hub";
import { riskScore, residualScore } from "@/lib/iso/risk";
import { objectiveProgressPct } from "@/lib/iso/objectives";
import {
  getIsoStage1Readiness,
  getIsoStage2Readiness,
} from "@/lib/iso/queries";
import { getIsoPolicyRegister } from "@/lib/iso/policy-register";
import { getControlsBoard } from "@/lib/program/queries";
import {
  ISO_STAGE2_QUESTIONS,
  ISO_SIM_AREAS,
} from "@/content/iso-stage2-questions";

/**
 * Single source of truth for the governance register CSV exports. Each builder
 * returns `{ filename, csv }` so the per-console export routes and the S34 audit
 * pack ZIP render identical files.
 */

export type RegisterCsv = { filename: string; csv: string };

/** Pure: escape a CSV cell (quote when it holds a comma/quote/newline). */
export function csvCell(v: unknown): string {
  let s = String(v ?? "");
  // Neutralise spreadsheet formula injection: a leading = + - @ (or tab/CR)
  // makes Excel/Sheets evaluate user-supplied text as a formula. Prefix a
  // single quote so it renders as literal text (OWASP CSV-injection guidance).
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  // Quote when the cell holds a quote/comma or ANY line break (CR, LF, or CRLF)
  // so a lone \r mid-value can't split a row in lenient CSV parsers.
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Pure: assemble a header + rows into CSV text. */
export function toCsv(header: string[], rows: unknown[][]): string {
  const lines = [header.map(csvCell).join(",")];
  for (const r of rows) lines.push(r.map(csvCell).join(","));
  return lines.join("\n");
}

const isoDay = (d: Date | null | undefined) =>
  d ? d.toISOString().slice(0, 10) : "";

/**
 * Control-library export for the Controls Center. `framework` (a framework key)
 * scopes the rows exactly like the /controls page — undefined = every framework,
 * "dpdp" (the default the page passes) = the DPDP control library. Rolled up
 * from the org's latest assessment via getControlsBoard, so the CSV mirrors what
 * the page renders (status/ownership/evidence/questions/dependency).
 */
export async function controlsRegisterCsv(
  orgId: string,
  framework?: string,
): Promise<RegisterCsv> {
  const cards = await getControlsBoard(orgId, framework);
  const csv = toCsv(
    [
      "code",
      "title",
      "category",
      "status",
      "frameworks",
      "owner",
      "reviewer",
      "lastReviewed",
      "questionsAnswered",
      "questionsTotal",
      "hasEvidence",
      "blocked",
      "blockedBy",
      "tier",
    ],
    cards.map((c) => [
      c.code,
      c.title,
      c.category,
      c.status,
      c.frameworks.join("; "),
      c.owner ?? "",
      c.reviewer ?? "",
      c.lastReviewed ?? "",
      c.questionsAnswered,
      c.questionsTotal,
      c.hasEvidence ? "yes" : "no",
      c.blocked ? "yes" : "no",
      c.blockedByCodes.join("; "),
      c.tier,
    ]),
  );
  return { filename: `controls-${framework ?? "all"}.csv`, csv };
}

export async function dsrRegisterCsv(orgId: string): Promise<RegisterCsv> {
  const rows = await prisma.dsrRequest.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "id",
      "type",
      "principalName",
      "principalEmail",
      "status",
      "source",
      "identityVerified",
      "verifiedAt",
      "createdAt",
      "slaDueAt",
      "closedAt",
      "dpbEscalatedAt",
      "dpbReference",
    ],
    rows.map((r) => [
      r.id,
      r.type,
      r.principalName,
      r.principalEmail,
      r.status,
      r.source,
      r.source === "portal" ? (r.identityVerified ? "yes" : "no") : "n/a",
      isoDay(r.verifiedAt),
      isoDay(r.createdAt),
      isoDay(r.slaDueAt),
      isoDay(r.closedAt),
      isoDay(r.dpbEscalatedAt),
      r.dpbReference ?? "",
    ]),
  );
  return { filename: "dpr-register.csv", csv };
}

export async function incidentRegisterCsv(orgId: string): Promise<RegisterCsv> {
  const rows = await prisma.incident.findMany({
    where: { orgId },
    orderBy: { discoveredAt: "desc" },
  });
  const csv = toCsv(
    [
      "id",
      "title",
      "type",
      "severity",
      "status",
      "affectedCount",
      "discoveredAt",
      "boardNotifiedAt",
      "principalsNotifiedAt",
      "closedAt",
    ],
    rows.map((r) => [
      r.id,
      r.title,
      r.type,
      r.severity,
      r.status,
      r.affectedCount ?? "",
      isoDay(r.discoveredAt),
      isoDay(r.boardNotifiedAt),
      isoDay(r.principalsNotifiedAt),
      isoDay(r.closedAt),
    ]),
  );
  return { filename: "incident-register.csv", csv };
}

export async function consentRegisterCsv(orgId: string): Promise<RegisterCsv> {
  const rows = await prisma.consentEntry.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    include: { purpose: { select: { name: true } } },
  });
  const csv = toCsv(
    ["subjectRef", "purpose", "granted", "source", "createdAt"],
    rows.map((r) => [
      r.subjectRef,
      r.purpose.name,
      r.granted ? "granted" : "withdrawn",
      r.source,
      r.createdAt.toISOString(),
    ]),
  );
  return { filename: "consent-ledger.csv", csv };
}

export async function processorRegisterCsv(
  orgId: string,
  now: Date = new Date(),
): Promise<RegisterCsv> {
  const vendors = await prisma.vendor.findMany({
    where: { orgId },
    orderBy: { name: "asc" },
    include: { dpa: true, _count: { select: { subProcessors: true } } },
  });
  const csv = toCsv(
    [
      "vendor",
      "processesPII",
      "riskRating",
      "dpaStatus",
      "dpaState",
      "effectiveDate",
      "expiryDate",
      "subProcessors",
    ],
    vendors.map((v) => [
      v.name,
      v.processesPII ? "yes" : "no",
      v.riskRating,
      v.dpa?.status ?? "none",
      dpaStatus(v.dpa?.status ?? "none", v.dpa?.expiryDate ?? null, now),
      isoDay(v.dpa?.effectiveDate),
      isoDay(v.dpa?.expiryDate),
      String(v._count.subProcessors),
    ]),
  );
  return { filename: "processor-register.csv", csv };
}

export async function dpiaRegisterCsv(orgId: string): Promise<RegisterCsv> {
  const rows = await prisma.dpia.findMany({
    where: { orgId },
    orderBy: { updatedAt: "desc" },
    include: { risks: true },
  });
  const csv = toCsv(
    [
      "id",
      "title",
      "status",
      "owner",
      "inherentRisk",
      "residualRisk",
      "openRisks",
      "decidedAt",
      "updatedAt",
    ],
    rows.map((r) => {
      const s = summarizeDpia(
        {
          inherentLikelihood: r.inherentLikelihood,
          inherentSeverity: r.inherentSeverity,
        },
        r.risks,
      );
      return [
        r.id,
        r.title,
        r.status,
        r.owner ?? "",
        s.inherentBand,
        s.residualBand,
        s.openRisks,
        isoDay(r.decidedAt),
        isoDay(r.updatedAt),
      ];
    }),
  );
  return { filename: "dpia-register.csv", csv };
}

export async function dataStoreRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const stores = await getDataStores(orgId);
  const csv = toCsv(
    [
      "name",
      "type",
      "environment",
      "region",
      "crossBorder",
      "encryptionAtRest",
      "categories",
      "sensitive",
      "childrensData",
      "retentionDays",
      "retentionStatus",
      "risk",
      "band",
    ],
    stores.map((s) => [
      s.name,
      s.type,
      s.environment,
      s.region ?? "",
      s.crossBorder ? "yes" : "no",
      s.encryptionAtRest ? "yes" : "no",
      s.categories.join("; "),
      s.sensitive ? "yes" : "no",
      s.childrensData ? "yes" : "no",
      s.retentionDays ?? "",
      s.retention,
      s.risk,
      s.band,
    ]),
  );
  return { filename: "data-store-register.csv", csv };
}

export async function personnelRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const people = await getPersonnel(orgId);
  const csv = toCsv(
    [
      "name",
      "email",
      "role",
      "department",
      "status",
      "accessCount",
      "trainingAcknowledged",
      "staleAccess",
      "startedAt",
      "offboardedAt",
    ],
    people.map((p) => [
      p.name,
      p.email,
      p.role ?? "",
      p.department ?? "",
      p.status,
      p.accessCount,
      p.acked ? "yes" : "no",
      p.staleAccess ? "yes" : "no",
      p.startedAt,
      p.offboardedAt ?? "",
    ]),
  );
  return { filename: "personnel-register.csv", csv };
}

/**
 * SEBI CSCRF standards register — the 90 native standards overlaid with the
 * org's latest assessment status (blank where not yet assessed).
 */
export async function retentionPolicyCsv(orgId: string): Promise<RegisterCsv> {
  const rows = await prisma.retentionPolicy.findMany({
    where: { orgId },
    orderBy: [{ legalHold: "desc" }, { createdAt: "desc" }],
  });
  const csv = toCsv(
    [
      "name",
      "scope",
      "target",
      "periodDays",
      "trigger",
      "legalHold",
      "notes",
      "createdAt",
    ],
    rows.map((p) => [
      p.name,
      p.scope,
      p.targetRef ?? "org-wide",
      p.periodDays,
      p.trigger,
      p.legalHold ? "yes" : "no",
      p.notes ?? "",
      isoDay(p.createdAt),
    ]),
  );
  return { filename: "retention-policies.csv", csv };
}

export async function retentionActionCsv(orgId: string): Promise<RegisterCsv> {
  const rows = await prisma.retentionAction.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    include: { policy: { select: { name: true } } },
  });
  const csv = toCsv(
    ["date", "action", "subject", "subjectLabel", "policy", "reason"],
    rows.map((a) => [
      isoDay(a.createdAt),
      a.action,
      a.subjectRef,
      a.subjectLabel ?? "",
      a.policy?.name ?? "",
      a.reason ?? "",
    ]),
  );
  return { filename: "retention-actions.csv", csv };
}

export async function governanceContactsCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.governanceContact.findMany({ where: { orgId } });
  const csv = toCsv(
    [
      "role",
      "name",
      "designation",
      "email",
      "phone",
      "escalationEmail",
      "slaDays",
      "published",
    ],
    rows.map((c) => [
      c.role,
      c.name,
      c.designation ?? "",
      c.email,
      c.phone ?? "",
      c.escalationEmail ?? "",
      c.slaDays ?? "",
      c.published ? "yes" : "no",
    ]),
  );
  return { filename: "governance-contacts.csv", csv };
}

export async function nomineeRegisterCsv(orgId: string): Promise<RegisterCsv> {
  const rows = await prisma.nominee.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "principalRef",
      "principalName",
      "nominee",
      "nomineeEmail",
      "relationship",
      "recordedAt",
    ],
    rows.map((n) => [
      n.principalRef,
      n.principalName ?? "",
      n.nomineeName,
      n.nomineeEmail ?? "",
      n.relationship ?? "",
      isoDay(n.createdAt),
    ]),
  );
  return { filename: "nominee-register.csv", csv };
}

/** Breach-notification artifacts (DPDP §8(6)) — Board + principal notices. */
export async function breachNoticeCsv(orgId: string): Promise<RegisterCsv> {
  const rows = await prisma.breachNotice.findMany({
    where: { orgId },
    include: { incident: { select: { title: true } } },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    ["incident", "kind", "status", "subject", "dispatchedAt", "createdAt"],
    rows.map((n) => [
      n.incident.title,
      n.kind,
      n.status,
      n.subject,
      n.dispatchedAt ? isoDay(n.dispatchedAt) : "",
      isoDay(n.createdAt),
    ]),
  );
  return { filename: "breach-notices.csv", csv };
}

/** Guardian / parental consent register (DPDP §9). */
export async function guardianConsentCsv(orgId: string): Promise<RegisterCsv> {
  const rows = await prisma.guardianConsent.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "childRef",
      "childName",
      "guardian",
      "relationship",
      "method",
      "status",
      "source",
      "verifiedAt",
      "withdrawnAt",
      "createdAt",
    ],
    rows.map((g) => [
      g.childRef,
      g.childName ?? "",
      g.guardianName ?? "",
      g.relationship ?? "",
      g.method,
      g.status,
      g.source,
      g.verifiedAt ? isoDay(g.verifiedAt) : "",
      g.withdrawnAt ? isoDay(g.withdrawnAt) : "",
      isoDay(g.createdAt),
    ]),
  );
  return { filename: "guardian-consents.csv", csv };
}

/** Independent data-audit register (DPDP §10 SDF). */
export async function dataAuditCsv(orgId: string): Promise<RegisterCsv> {
  const rows = await prisma.dataAudit.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "auditor",
      "scope",
      "status",
      "periodStart",
      "periodEnd",
      "conductedAt",
      "findings",
      "reportRef",
      "createdAt",
    ],
    rows.map((a) => [
      a.auditor,
      a.scope ?? "",
      a.status,
      a.periodStart ? isoDay(a.periodStart) : "",
      a.periodEnd ? isoDay(a.periodEnd) : "",
      a.conductedAt ? isoDay(a.conductedAt) : "",
      a.findings ?? "",
      a.reportRef ?? "",
      isoDay(a.createdAt),
    ]),
  );
  return { filename: "data-audits.csv", csv };
}

/** Cross-border transfer register (DPDP §16). */
export async function crossBorderTransferCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const [rows, restricted] = await Promise.all([
    prisma.crossBorderTransfer.findMany({
      where: { orgId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.restrictedCountry.findMany({
      where: { orgId },
      select: { country: true },
    }),
  ]);
  const set = new Set(restricted.map((r) => r.country.trim().toLowerCase()));
  const csv = toCsv(
    [
      "destination",
      "restricted",
      "recipient",
      "basis",
      "dataCategories",
      "status",
      "safeguards",
      "createdAt",
    ],
    rows.map((t) => [
      t.destination,
      set.has(t.destination.trim().toLowerCase()) ? "yes" : "no",
      t.recipient ?? "",
      t.basis ?? "",
      t.dataCategories.join("; "),
      t.status,
      t.safeguards ?? "",
      isoDay(t.createdAt),
    ]),
  );
  return { filename: "cross-border-transfers.csv", csv };
}

export async function privacyNoticeCsv(orgId: string): Promise<RegisterCsv> {
  const notice = await prisma.privacyNotice.findUnique({
    where: { orgId },
    include: { texts: { orderBy: { language: "asc" } } },
  });
  const complete = (t: {
    purposesData: string;
    rights: string;
    grievance: string;
  }) => !!t.purposesData.trim() && !!t.rights.trim() && !!t.grievance.trim();
  const csv = toCsv(
    ["language", "status", "version", "itemsComplete", "updatedAt"],
    (notice?.texts ?? []).map((t) => [
      t.language,
      notice?.status ?? "draft",
      String(notice?.version ?? 0),
      complete(t) ? "yes" : "no",
      isoDay(t.updatedAt),
    ]),
  );
  return { filename: "privacy-notice.csv", csv };
}

export async function consentManagerEventCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.consentManagerEvent.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    ["createdAt", "action", "verified", "subjectRef", "purposeRef"],
    rows.map((e) => [
      isoDay(e.createdAt),
      e.action,
      e.verified ? "yes" : "no",
      e.subjectRef ?? "",
      e.purposeRef ?? "",
    ]),
  );
  return { filename: "consent-manager-events.csv", csv };
}

export async function sebiStandardsRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const latest = await findLatestSebiAssessment(orgId);
  const statusByCode = new Map<string, string>();
  if (latest) {
    const items = await prisma.assessmentItem.findMany({
      where: { assessmentId: latest.id },
      select: { status: true, control: { select: { code: true } } },
    });
    for (const it of items) statusByCode.set(it.control.code, it.status);
  }
  const csv = toCsv(
    [
      "code",
      "function",
      "category",
      "title",
      "riskWeight",
      "status",
      "torClauses",
    ],
    SEBI_CSCRF_STANDARDS.map((s) => [
      s.code,
      s.fn,
      s.category,
      s.title,
      s.riskWeight,
      statusByCode.get(`SEBI-${s.code}`) ?? "not_assessed",
      s.torClauses.join("; "),
    ]),
  );
  return { filename: "sebi-cscrf-standards.csv", csv };
}

/** SEBI obligation register — recurring obligations with due status. */
export async function sebiObligationsRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const records = await prisma.sebiObligationRecord.findMany({
    where: { orgId },
  });
  const byKey = new Map(records.map((r) => [r.obligationKey, r]));
  const now = new Date();
  const csv = toCsv(
    [
      "obligation",
      "cadence",
      "standards",
      "clause",
      "owner",
      "lastCompletedAt",
      "nextDueAt",
      "status",
    ],
    SEBI_OBLIGATIONS.map((o) => {
      const rec = byKey.get(o.key) ?? null;
      const last = rec?.lastCompletedAt ?? null;
      return [
        o.title,
        o.cadence,
        o.standardCodes.join("; "),
        o.clause,
        rec?.owner ?? o.owner,
        isoDay(last),
        isoDay(computeNextDue(o.cadence, last)),
        dueStatus(o.cadence, last, now),
      ];
    }),
  );
  return { filename: "sebi-obligations.csv", csv };
}

/** SEBI VAPT register — engagements with severity counts + statutory dates. */
export async function sebiVaptRegisterCsv(orgId: string): Promise<RegisterCsv> {
  const rows = await prisma.sebiVaptEngagement.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "title",
      "auditor",
      "period",
      "status",
      "completedAt",
      "reportSubmittedAt",
      "revalidatedAt",
      "identified(C/H/M/L)",
      "open(C/H/M/L)",
    ],
    rows.map((r) => [
      r.title,
      r.auditorName ?? "",
      r.periodOfAudit ?? "",
      r.status,
      isoDay(r.completedAt),
      isoDay(r.reportSubmittedAt),
      isoDay(r.revalidatedAt),
      `${r.identifiedCritical}/${r.identifiedHigh}/${r.identifiedMedium}/${r.identifiedLow}`,
      `${r.openCritical}/${r.openHigh}/${r.openMedium}/${r.openLow}`,
    ]),
  );
  return { filename: "sebi-vapt.csv", csv };
}

/** SEBI cyber-audit register — coverage, statutory dates, observations. */
export async function sebiCyberAuditRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.sebiCyberAudit.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "title",
      "auditor",
      "period",
      "status",
      "criticalCovered",
      "criticalTotal",
      "completedAt",
      "reportSubmittedAt",
      "followOnAuditAt",
      "mdCeoDeclaredAt",
      "open(C/H/M/L)",
    ],
    rows.map((r) => [
      r.title,
      r.auditorName ?? "",
      r.periodOfAudit ?? "",
      r.status,
      r.criticalSystemsCovered,
      r.criticalSystemsTotal,
      isoDay(r.completedAt),
      isoDay(r.reportSubmittedAt),
      isoDay(r.followOnAuditAt),
      isoDay(r.mdCeoDeclaredAt),
      `${r.openCritical}/${r.openHigh}/${r.openMedium}/${r.openLow}`,
    ]),
  );
  return { filename: "sebi-cyber-audit.csv", csv };
}

/** SEBI CCI filing register — index + band + lifecycle dates. */
export async function sebiCciFilingRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.sebiCciFiling.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "period",
      "method",
      "status",
      "index",
      "band",
      "assessedAt",
      "itCommitteeApprovedAt",
      "submittedAt",
    ],
    rows.map((r) => [
      r.periodLabel,
      r.method,
      r.status,
      r.indexValue ?? "",
      r.band ?? "",
      isoDay(r.assessedAt),
      isoDay(r.itCommitteeApprovedAt),
      isoDay(r.submittedAt),
    ]),
  );
  return { filename: "sebi-cci-filings.csv", csv };
}

/** SEBI submission tracker register — statutory filings + reporting authority. */
export async function sebiSubmissionRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.sebiSubmission.findMany({
    where: { orgId },
    orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
  });
  const csv = toCsv(
    [
      "kind",
      "period",
      "reportingAuthority",
      "status",
      "dueAt",
      "submittedAt",
      "acknowledgementRef",
    ],
    rows.map((r) => [
      r.kind,
      r.periodLabel,
      r.reportingAuthority,
      r.status,
      isoDay(r.dueAt),
      isoDay(r.submittedAt),
      r.acknowledgementRef ?? "",
    ]),
  );
  return { filename: "sebi-submissions.csv", csv };
}

/** SEBI supply-chain / SBOM register. */
export async function sebiSupplyChainRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.sebiSupplyChainEntry.findMany({
    where: { orgId },
    orderBy: [{ critical: "desc" }, { createdAt: "desc" }],
  });
  const csv = toCsv(
    [
      "name",
      "kind",
      "critical",
      "sbomObtained",
      "sbomRef",
      "concentrationRisk",
      "lastReviewedAt",
    ],
    rows.map((r) => [
      r.name,
      r.kind,
      r.critical ? "yes" : "no",
      r.sbomObtained ? "yes" : "no",
      r.sbomRef ?? "",
      r.concentrationRisk ? "yes" : "no",
      isoDay(r.lastReviewedAt),
    ]),
  );
  return { filename: "sebi-supply-chain.csv", csv };
}

/** SEBI exception register — open observations after follow-on audit / VAPT. */
export async function sebiExceptionRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.sebiException.findMany({
    where: { orgId },
    orderBy: [{ closed: "asc" }, { createdAt: "desc" }],
  });
  const csv = toCsv(
    [
      "title",
      "source",
      "category",
      "risk",
      "boardApproved",
      "approvedTimeline",
      "status",
    ],
    rows.map((r) => [
      r.title,
      r.source,
      r.category,
      r.riskRating,
      r.boardApproved ? "yes" : "no",
      isoDay(r.approvedTimeline),
      r.closed ? "closed" : "open",
    ]),
  );
  return { filename: "sebi-exceptions.csv", csv };
}

/** SEBI SOC functional-efficacy register (Annexure-N). */
export async function sebiSocEfficacyRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.sebiSocEfficacyReview.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "period",
      "socType",
      "status",
      "efficacyPercent",
      "reviewedAt",
      "submittedAt",
      "reportRef",
    ],
    rows.map((r) => [
      r.periodLabel,
      r.socType,
      r.status,
      r.efficacyPercent ?? "",
      isoDay(r.reviewedAt),
      isoDay(r.submittedAt),
      r.reportRef ?? "",
    ]),
  );
  return { filename: "sebi-soc-efficacy.csv", csv };
}

/** All governance registers, for the audit-pack ZIP. SEBI sheets appear only when entitled. */
// ── ISO/IEC 27001 registers ─────────────────────────────────────────────

/** SoA register — the 93 Annex A controls with applicability, status, justification. */
export async function isoSoaRegisterCsv(orgId: string): Promise<RegisterCsv> {
  const [rows, evidence] = await Promise.all([
    prisma.isoSoaEntry.findMany({ where: { orgId } }),
    prisma.isoControlEvidence.groupBy({
      by: ["controlCode"],
      where: { orgId },
      _count: { _all: true },
    }),
  ]);
  const byCode = new Map(rows.map((r) => [r.controlCode, r]));
  const evCount = new Map(evidence.map((e) => [e.controlCode, e._count._all]));
  const csv = toCsv(
    [
      "code",
      "theme",
      "title",
      "applicable",
      "status",
      "owner",
      "evidenceCount",
      "justification",
    ],
    ISO_27001_ANNEX_A.map((c) => {
      const e = byCode.get(c.code);
      return [
        c.code,
        ISO_THEME[c.theme].label,
        c.title,
        e ? (e.applicable ? "Yes" : "No") : "Yes",
        e ? e.status : "planned",
        e?.owner ?? "",
        evCount.get(c.code) ?? 0,
        e?.justification ?? "",
      ];
    }),
  );
  return { filename: "iso-27001-soa.csv", csv };
}

/**
 * Evidence register — one row per IsoControlEvidence reference across all Annex
 * A controls, with source, freshness, owner + applicability. Powers the
 * Evidence Hub export and the audit-pack ZIP.
 */
export async function isoEvidenceRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const [evidence, soa] = await Promise.all([
    prisma.isoControlEvidence.findMany({ where: { orgId } }),
    prisma.isoSoaEntry.findMany({
      where: { orgId },
      select: { controlCode: true, applicable: true, owner: true },
    }),
  ]);
  const annexByCode = new Map(ISO_27001_ANNEX_A.map((c) => [c.code, c]));
  const soaByCode = new Map(soa.map((s) => [s.controlCode, s]));
  const now = new Date();
  const sorted = [...evidence].sort(
    (a, b) =>
      a.controlCode.localeCompare(b.controlCode) ||
      a.label.localeCompare(b.label),
  );
  const csv = toCsv(
    [
      "code",
      "theme",
      "title",
      "evidence",
      "source",
      "url",
      "note",
      "reviewedAt",
      "validUntil",
      "freshness",
      "applicable",
      "owner",
    ],
    sorted.map((ev) => {
      const ctl = annexByCode.get(ev.controlCode);
      const s = soaByCode.get(ev.controlCode);
      return [
        ev.controlCode,
        ctl ? ISO_THEME[ctl.theme].label : "",
        ctl?.title ?? "",
        ev.label,
        sourceLabel(ev.source),
        ev.url ?? "",
        ev.note ?? "",
        isoDay(ev.reviewedAt),
        isoDay(ev.validUntil),
        evidenceFreshness(ev.validUntil, now),
        s ? (s.applicable ? "Yes" : "No") : "Yes",
        s?.owner ?? "",
      ];
    }),
  );
  return { filename: "iso-27001-evidence.csv", csv };
}

/**
 * Risk ⇄ control traceability (ISO 6.1.3) — per applicable Annex A control, how
 * many risks map to it and whether its inclusion is risk-justified.
 */
export async function isoTraceabilityRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const [risks, soa] = await Promise.all([
    prisma.isoRiskItem.findMany({
      where: { orgId },
      select: { controlCodes: true },
    }),
    prisma.isoSoaEntry.findMany({
      where: { orgId },
      select: { controlCode: true, applicable: true },
    }),
  ]);
  const soaByCode = new Map(soa.map((s) => [s.controlCode, s]));
  const applicableOf = (code: string) =>
    soaByCode.get(code)?.applicable ?? true;
  const riskCountByCode = new Map<string, number>();
  for (const r of risks) {
    for (const code of new Set(r.controlCodes)) {
      riskCountByCode.set(code, (riskCountByCode.get(code) ?? 0) + 1);
    }
  }
  const csv = toCsv(
    ["code", "theme", "title", "applicable", "riskCount", "riskJustified"],
    ISO_27001_ANNEX_A.map((c) => {
      const applicable = applicableOf(c.code);
      const rc = riskCountByCode.get(c.code) ?? 0;
      return [
        c.code,
        ISO_THEME[c.theme].label,
        c.title,
        applicable ? "Yes" : "No",
        rc,
        applicable ? (rc > 0 ? "Yes" : "No") : "n/a",
      ];
    }),
  );
  return { filename: "iso-27001-control-risk-coverage.csv", csv };
}

/**
 * Stage 1 (documentation) readiness checklist — gate / group / status.
 * Reuses getIsoStage1Readiness (single source of truth with the dashboard +
 * certification page). getIsoWorkspace is request-memoised (React cache()), so
 * the PDF path + the Stage 1/2 CSVs share one workspace fetch per ZIP build.
 */
export async function isoStage1ChecklistCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const s = await getIsoStage1Readiness(orgId);
  const csv = toCsv(
    ["gate", "group", "status", "detail"],
    s.items.map((i) => [i.label, i.group, i.status, i.detail]),
  );
  return { filename: "iso-27001-stage1-readiness.csv", csv };
}

/** Stage 2 (certification audit) readiness checklist — gate / group / status. */
export async function isoStage2ChecklistCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const s = await getIsoStage2Readiness(orgId);
  const csv = toCsv(
    ["gate", "group", "status", "detail"],
    s.items.map((i) => [i.label, i.group, i.status, i.detail]),
  );
  return { filename: "iso-27001-stage2-readiness.csv", csv };
}

/** Risk register — likelihood × impact, treatment, mapped Annex A controls. */
export async function isoRiskRegisterCsv(orgId: string): Promise<RegisterCsv> {
  const rows = await prisma.isoRiskItem.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "title",
      "asset",
      "likelihood",
      "impact",
      "inherentScore",
      "treatment",
      "controlCodes",
      "ownerRole",
      "status",
      "residualLikelihood",
      "residualImpact",
      "residualScore",
      "acceptedBy",
      "acceptedAt",
      "reviewDate",
    ],
    rows.map((r) => [
      r.title,
      r.asset ?? "",
      r.likelihood,
      r.impact,
      riskScore(r.likelihood, r.impact),
      r.treatment,
      r.controlCodes.join("; "),
      r.ownerRole ?? "",
      r.status,
      r.residualLikelihood ?? "",
      r.residualImpact ?? "",
      residualScore(r.residualLikelihood, r.residualImpact) ?? "",
      r.acceptedBy ?? "",
      isoDay(r.acceptedAt),
      isoDay(r.reviewDate),
    ]),
  );
  return { filename: "iso-27001-risk-register.csv", csv };
}

/** Information security objectives register — clause 6.2 (measurable objectives). */
export async function isoObjectivesRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoObjective.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "title",
      "ownerRole",
      "metric",
      "unit",
      "baseline",
      "target",
      "current",
      "progressPct",
      "status",
      "dueDate",
      "controlCodes",
      "lastReviewedAt",
    ],
    rows.map((r) => [
      r.title,
      r.ownerRole ?? "",
      r.metric ?? "",
      r.unit ?? "",
      r.baseline ?? "",
      r.target ?? "",
      r.current ?? "",
      objectiveProgressPct(r.baseline, r.target, r.current) ?? "",
      r.status,
      isoDay(r.dueDate),
      r.controlCodes.join("; "),
      isoDay(r.lastReviewedAt),
    ]),
  );
  return { filename: "iso-27001-objectives-register.csv", csv };
}

/** Asset inventory register — Annex A 5.9 (inventory) + 5.12 (classification). */
export async function isoAssetsRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoAsset.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "name",
      "assetType",
      "classification",
      "ownerRole",
      "location",
      "controlCodes",
      "status",
      "description",
    ],
    rows.map((a) => [
      a.name,
      a.assetType,
      a.classification,
      a.ownerRole ?? "",
      a.location ?? "",
      a.controlCodes.join("; "),
      a.status,
      a.description ?? "",
    ]),
  );
  return { filename: "iso-27001-asset-inventory.csv", csv };
}

/** Supplier security register — Annex A 5.19–5.23 (supplier relationships). */
export async function isoSuppliersRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoSupplier.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "name",
      "service",
      "tier",
      "dataAccess",
      "ownerRole",
      "agreementInPlace",
      "reviewCadence",
      "lastReviewedAt",
      "controlCodes",
      "status",
      "notes",
    ],
    rows.map((s) => [
      s.name,
      s.service ?? "",
      s.tier,
      s.dataAccess,
      s.ownerRole ?? "",
      s.agreementInPlace ? "yes" : "no",
      s.reviewCadence,
      isoDay(s.lastReviewedAt),
      s.controlCodes.join("; "),
      s.status,
      s.notes ?? "",
    ]),
  );
  return { filename: "iso-27001-supplier-register.csv", csv };
}

/** Business continuity & ICT readiness register — Annex A 5.29 / 5.30. */
export async function isoContinuityRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoContinuityPlan.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "name",
      "planType",
      "criticality",
      "rtoHours",
      "rpoHours",
      "ownerRole",
      "testCadence",
      "lastTestedAt",
      "controlCodes",
      "status",
      "strategy",
      "description",
    ],
    rows.map((p) => [
      p.name,
      p.planType,
      p.criticality,
      p.rtoHours != null ? String(p.rtoHours) : "",
      p.rpoHours != null ? String(p.rpoHours) : "",
      p.ownerRole ?? "",
      p.testCadence,
      isoDay(p.lastTestedAt),
      p.controlCodes.join("; "),
      p.status,
      p.strategy ?? "",
      p.description,
    ]),
  );
  return { filename: "iso-27001-continuity-register.csv", csv };
}

/** Technical vulnerability, patch & backup-test register — Annex A 8.8 / 8.13. */
export async function isoVulnerabilityRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoVulnerability.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "title",
      "category",
      "severity",
      "source",
      "reference",
      "affectedAsset",
      "ownerRole",
      "status",
      "dueDate",
      "resolvedAt",
      "controlCodes",
      "notes",
    ],
    rows.map((r) => [
      r.title,
      r.category,
      r.severity,
      r.source,
      r.reference ?? "",
      r.affectedAsset ?? "",
      r.ownerRole ?? "",
      r.status,
      isoDay(r.dueDate),
      isoDay(r.resolvedAt),
      r.controlCodes.join("; "),
      r.notes ?? "",
    ]),
  );
  return { filename: "iso-27001-vulnerability-register.csv", csv };
}

/** Access-review (recertification) campaign register — Annex A 5.18. */
export async function isoAccessReviewRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoAccessReview.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "name",
      "scope",
      "reviewerRole",
      "cadence",
      "status",
      "dueDate",
      "completedAt",
      "entriesReviewed",
      "accessRevoked",
      "controlCodes",
      "notes",
    ],
    rows.map((r) => [
      r.name,
      r.scope,
      r.reviewerRole ?? "",
      r.cadence,
      r.status,
      isoDay(r.dueDate),
      isoDay(r.completedAt),
      r.entriesReviewed != null ? String(r.entriesReviewed) : "",
      r.accessRevoked != null ? String(r.accessRevoked) : "",
      r.controlCodes.join("; "),
      r.notes ?? "",
    ]),
  );
  return { filename: "iso-27001-access-reviews.csv", csv };
}

/** ISMS policy library — clause 5.2 / Annex A 5.1, catalog ⨝ produced docs. */
export async function isoPoliciesRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const { items } = await getIsoPolicyRegister(orgId);
  const csv = toCsv(
    [
      "group",
      "policy",
      "annexRefs",
      "status",
      "source",
      "version",
      "owner",
      "reviewDue",
      "overdue",
      "updatedAt",
    ],
    items.map(({ entry, doc }) => [
      entry.group,
      entry.title,
      entry.annexRefs.join("; "),
      doc?.status ?? "not_created",
      doc?.source ?? "",
      doc ? String(doc.version) : "",
      doc?.ownerName ?? "",
      doc?.reviewDueAt ?? "",
      doc?.overdue ? "yes" : "",
      doc?.updatedAt ?? "",
    ]),
  );
  return { filename: "iso-27001-policy-library.csv", csv };
}

/** Remediation backlog — clause 10.1 corrective action / improvement tasks. */
export async function isoRemediationRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoRemediationTask.findMany({
    where: { orgId },
    orderBy: [{ status: "asc" }, { priority: "desc" }, { createdAt: "asc" }],
  });
  const csv = toCsv(
    [
      "title",
      "status",
      "priority",
      "source",
      "controlCode",
      "ownerRole",
      "dueDate",
      "detail",
    ],
    rows.map((r) => [
      r.title,
      r.status,
      r.priority,
      r.source,
      r.controlCode ?? "",
      r.ownerRole ?? "",
      isoDay(r.dueDate),
      r.detail ?? "",
    ]),
  );
  return { filename: "iso-27001-remediation-backlog.csv", csv };
}

/** Legal & regulatory requirements register — Annex A 5.31. */
export async function isoLegalRegisterCsv(orgId: string): Promise<RegisterCsv> {
  const rows = await prisma.isoLegalRequirement.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "title",
      "requirementType",
      "jurisdiction",
      "reference",
      "obligationSummary",
      "howAddressed",
      "ownerRole",
      "status",
      "controlCodes",
      "nextReviewDate",
      "lastReviewedAt",
    ],
    rows.map((r) => [
      r.title,
      r.requirementType,
      r.jurisdiction ?? "",
      r.reference ?? "",
      r.obligationSummary,
      r.howAddressed ?? "",
      r.ownerRole ?? "",
      r.status,
      r.controlCodes.join("; "),
      isoDay(r.nextReviewDate),
      isoDay(r.lastReviewedAt),
    ]),
  );
  return { filename: "iso-27001-legal-register.csv", csv };
}

/** Interested parties register — clause 4.2 stakeholders + requirements. */
export async function isoPartiesRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoInterestedParty.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "name",
      "category",
      "needs",
      "howAddressed",
      "ownerRole",
      "influence",
      "status",
      "nextReviewDate",
      "lastReviewedAt",
    ],
    rows.map((p) => [
      p.name,
      p.category,
      p.needs,
      p.howAddressed ?? "",
      p.ownerRole ?? "",
      p.influence,
      p.status,
      isoDay(p.nextReviewDate),
      isoDay(p.lastReviewedAt),
    ]),
  );
  return { filename: "iso-27001-interested-parties.csv", csv };
}

/** Context & issues register — clause 4.1 internal/external issues. */
export async function isoContextRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoContextIssue.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "title",
      "context",
      "category",
      "description",
      "implication",
      "nature",
      "status",
      "ownerRole",
      "nextReviewDate",
      "lastReviewedAt",
    ],
    rows.map((i) => [
      i.title,
      i.context,
      i.category,
      i.description,
      i.implication ?? "",
      i.nature,
      i.status,
      i.ownerRole ?? "",
      isoDay(i.nextReviewDate),
      isoDay(i.lastReviewedAt),
    ]),
  );
  return { filename: "iso-27001-context-issues.csv", csv };
}

/** Roles, responsibilities & authorities register — clause 5.3. */
export async function isoRolesRegisterCsv(orgId: string): Promise<RegisterCsv> {
  const rows = await prisma.isoRole.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "roleTitle",
      "assignee",
      "responsibilities",
      "authority",
      "area",
      "ensuresConformance",
      "reportsPerformance",
      "status",
      "nextReviewDate",
      "lastReviewedAt",
    ],
    rows.map((r) => [
      r.roleTitle,
      r.assignee ?? "",
      r.responsibilities,
      r.authority ?? "",
      r.area,
      r.ensuresConformance ? "yes" : "no",
      r.reportsPerformance ? "yes" : "no",
      r.status,
      isoDay(r.nextReviewDate),
      isoDay(r.lastReviewedAt),
    ]),
  );
  return { filename: "iso-27001-roles.csv", csv };
}

/** Continual improvement / OFI log — clause 10.1. */
export async function isoImprovementsRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoImprovement.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "title",
      "source",
      "priority",
      "status",
      "ownerRole",
      "benefit",
      "outcome",
      "targetDate",
      "completedAt",
      "description",
    ],
    rows.map((r) => [
      r.title,
      r.source,
      r.priority,
      r.status,
      r.ownerRole ?? "",
      r.benefit ?? "",
      r.outcome ?? "",
      isoDay(r.targetDate),
      isoDay(r.completedAt),
      r.description,
    ]),
  );
  return { filename: "iso-27001-improvements.csv", csv };
}

/** ISMS change log — clause 6.3 planned changes. */
export async function isoChangesRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoChange.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "title",
      "changeType",
      "status",
      "reason",
      "impact",
      "ownerRole",
      "controlCodes",
      "targetDate",
      "implementedAt",
      "description",
    ],
    rows.map((c) => [
      c.title,
      c.changeType,
      c.status,
      c.reason ?? "",
      c.impact ?? "",
      c.ownerRole ?? "",
      c.controlCodes.join("; "),
      isoDay(c.targetDate),
      isoDay(c.implementedAt),
      c.description,
    ]),
  );
  return { filename: "iso-27001-change-log.csv", csv };
}

/** Mock Stage 2 audit rehearsal — clause 9.2 self-rated auditor questions. */
export async function isoMockAuditCsv(orgId: string): Promise<RegisterCsv> {
  const rows = await prisma.isoAuditSimResponse.findMany({ where: { orgId } });
  const byId = new Map(rows.map((r) => [r.questionId, r]));
  const areaLabel = new Map(ISO_SIM_AREAS.map((a) => [a.key, a.label]));
  const csv = toCsv(
    ["area", "clause", "question", "status", "note"],
    ISO_STAGE2_QUESTIONS.map((q) => {
      const r = byId.get(q.id);
      return [
        areaLabel.get(q.area) ?? q.area,
        q.clause,
        q.question,
        r?.status ?? "",
        r?.note ?? "",
      ];
    }),
  );
  return { filename: "iso-27001-mock-audit.csv", csv };
}

/** SoA version snapshots — clause 7.5 controlled-document history. */
export async function isoSoaSnapshotsCsv(orgId: string): Promise<RegisterCsv> {
  const rows = await prisma.isoSoaSnapshot.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "label",
      "capturedAt",
      "capturedBy",
      "applicable",
      "justified",
      "implemented",
      "completenessPct",
      "implementedPct",
      "note",
    ],
    rows.map((s) => {
      const sum = (s.summary ?? {}) as Record<string, number>;
      return [
        s.label,
        isoDay(s.createdAt),
        s.capturedByName ?? "",
        sum.applicable ?? "",
        sum.justified ?? "",
        sum.implemented ?? "",
        sum.completenessPct ?? "",
        sum.implementedPct ?? "",
        s.note ?? "",
      ];
    }),
  );
  return { filename: "iso-27001-soa-snapshots.csv", csv };
}

/** Monitoring & measurement programme register — clause 9.1. */
export async function isoMeasuresRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoMeasure.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "name",
      "method",
      "cadence",
      "monitorRole",
      "analysisCadence",
      "analysisRole",
      "target",
      "lastResult",
      "lastMeasuredAt",
      "controlCodes",
      "status",
    ],
    rows.map((m) => [
      m.name,
      m.method ?? "",
      m.cadence,
      m.monitorRole ?? "",
      m.analysisCadence ?? "",
      m.analysisRole ?? "",
      m.target ?? "",
      m.lastResult ?? "",
      isoDay(m.lastMeasuredAt),
      m.controlCodes.join("; "),
      m.status,
    ]),
  );
  return { filename: "iso-27001-measures-register.csv", csv };
}

/** Measurement history — clause 9.1, one row per recorded reading (trend). */
export async function isoMeasurementHistoryCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoMeasurement.findMany({
    where: { orgId },
    orderBy: [{ measureId: "asc" }, { measuredAt: "asc" }],
    include: { measure: { select: { name: true } } },
  });
  const csv = toCsv(
    ["measure", "value", "measuredAt", "note"],
    rows.map((r) => [
      r.measure?.name ?? "",
      r.value,
      isoDay(r.measuredAt),
      r.note ?? "",
    ]),
  );
  return { filename: "iso-27001-measurement-history.csv", csv };
}

/** Competence register — clause 7.2 competence requirements + evidence. */
export async function isoCompetenceRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoCompetence.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "roleTitle",
      "personName",
      "requiredCompetence",
      "evidenceType",
      "evidenceRef",
      "status",
      "acquiredAt",
      "nextReviewDate",
      "controlCodes",
      "lastReviewedAt",
    ],
    rows.map((c) => [
      c.roleTitle,
      c.personName ?? "",
      c.requiredCompetence,
      c.evidenceType,
      c.evidenceRef ?? "",
      c.status,
      isoDay(c.acquiredAt),
      isoDay(c.nextReviewDate),
      c.controlCodes.join("; "),
      isoDay(c.lastReviewedAt),
    ]),
  );
  return { filename: "iso-27001-competence-register.csv", csv };
}

/** Communication register — clause 7.4 internal/external communications. */
export async function isoCommunicationRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoCommunication.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "topic",
      "direction",
      "audience",
      "channel",
      "cadence",
      "ownerRole",
      "lastCommunicatedAt",
      "controlCodes",
      "status",
    ],
    rows.map((c) => [
      c.topic,
      c.direction,
      c.audience ?? "",
      c.channel ?? "",
      c.cadence,
      c.ownerRole ?? "",
      isoDay(c.lastCommunicatedAt),
      c.controlCodes.join("; "),
      c.status,
    ]),
  );
  return { filename: "iso-27001-communication-register.csv", csv };
}

/** Awareness register — clause 7.3 activities + topic coverage + completion. */
export async function isoAwarenessRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoAwarenessActivity.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    [
      "topic",
      "audience",
      "method",
      "cadence",
      "coversPolicy",
      "coversContribution",
      "coversImplications",
      "audienceSize",
      "completedCount",
      "ownerRole",
      "lastDeliveredAt",
      "controlCodes",
      "status",
    ],
    rows.map((a) => [
      a.topic,
      a.audience ?? "",
      a.method ?? "",
      a.cadence,
      a.coversPolicy ? "yes" : "no",
      a.coversContribution ? "yes" : "no",
      a.coversImplications ? "yes" : "no",
      a.audienceSize == null ? "" : String(a.audienceSize),
      a.completedCount == null ? "" : String(a.completedCount),
      a.ownerRole ?? "",
      isoDay(a.lastDeliveredAt),
      a.controlCodes.join("; "),
      a.status,
    ]),
  );
  return { filename: "iso-27001-awareness-register.csv", csv };
}

/** Internal audit register — clause 9.2 audits with finding counts. */
export async function isoAuditRegisterCsv(orgId: string): Promise<RegisterCsv> {
  const rows = await prisma.isoAudit.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    include: { findings: { select: { type: true } } },
  });
  const csv = toCsv(
    [
      "title",
      "scope",
      "auditor",
      "scheduled",
      "status",
      "findings",
      "closedAt",
    ],
    rows.map((r) => [
      r.title,
      r.scope,
      r.auditorName ?? "",
      isoDay(r.scheduledDate),
      r.status,
      String(r.findings.length),
      isoDay(r.closedAt),
    ]),
  );
  return { filename: "iso-27001-internal-audits.csv", csv };
}

/** Nonconformity & CAPA register — internal audit + external auditor findings. */
export async function isoNonconformityRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const [internal, external] = await Promise.all([
    prisma.isoAuditFinding.findMany({
      where: { audit: { orgId } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.auditFinding.findMany({
      where: { orgId, framework: "iso_27001" },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const rows: unknown[][] = [
    ...internal.map((f) => [
      "Internal audit",
      f.controlCode ?? "Management-system",
      f.type,
      f.description,
      f.ownerRole ?? "",
      isoDay(f.dueDate),
      f.status,
    ]),
    ...external.map((f) => [
      "External auditor",
      f.controlCode ?? "Management-system",
      f.severity,
      f.title + (f.detail ? ` — ${f.detail}` : ""),
      "",
      "",
      f.status,
    ]),
  ];
  const csv = toCsv(
    [
      "source",
      "ref",
      "classification",
      "description",
      "owner",
      "due",
      "status",
    ],
    rows,
  );
  return { filename: "iso-27001-nonconformities.csv", csv };
}

/** Management review register — clause 9.3 reviews with input coverage. */
export async function isoManagementReviewRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoManagementReview.findMany({
    where: { orgId },
    orderBy: { heldOn: "desc" },
    include: { items: { select: { kind: true, status: true } } },
  });
  const csv = toCsv(
    ["heldOn", "attendees", "inputsCoveredPct", "decisions", "openActions"],
    rows.map((r) => {
      const decisions = r.items.filter((i) => i.kind === "decision").length;
      const openActions = r.items.filter(
        (i) => i.kind === "action" && i.status !== "done",
      ).length;
      return [
        isoDay(r.heldOn),
        r.attendees,
        reviewInputCompleteness(r.inputs as Record<string, boolean>),
        decisions,
        openActions,
      ];
    }),
  );
  return { filename: "iso-27001-management-reviews.csv", csv };
}

/** Obligation register — recurring certification-lifecycle obligations. */
export async function isoObligationRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const rows = await prisma.isoObligation.findMany({
    where: { orgId },
    orderBy: { dueDate: "asc" },
  });
  const csv = toCsv(
    [
      "type",
      "title",
      "cadence",
      "ownerRole",
      "dueDate",
      "status",
      "completedAt",
    ],
    rows.map((r) => [
      obligationTypeLabel(r.type),
      r.title,
      r.cadence,
      r.ownerRole ?? "",
      isoDay(r.dueDate),
      r.status,
      isoDay(r.completedAt),
    ]),
  );
  return { filename: "iso-27001-obligations.csv", csv };
}

/** Certification register — the lifecycle stage + certification-body details. */
export async function isoCertificationRegisterCsv(
  orgId: string,
): Promise<RegisterCsv> {
  const c = await prisma.isoCertification.findUnique({ where: { orgId } });
  const csv = toCsv(
    [
      "stage",
      "certBody",
      "leadAuditor",
      "certNumber",
      "auditCycle",
      "certifiedAt",
      "expiresAt",
      "nextAuditDate",
    ],
    c
      ? [
          [
            c.stage,
            c.certBody ?? "",
            c.leadAuditor ?? "",
            c.certNumber ?? "",
            c.auditCycle ?? "",
            isoDay(c.certifiedAt),
            isoDay(c.expiresAt),
            isoDay(c.nextAuditDate),
          ],
        ]
      : [],
  );
  return { filename: "iso-27001-certification.csv", csv };
}

export async function allRegisterCsvs(orgId: string): Promise<RegisterCsv[]> {
  const base = await Promise.all([
    dsrRegisterCsv(orgId),
    incidentRegisterCsv(orgId),
    consentRegisterCsv(orgId),
    processorRegisterCsv(orgId),
    dpiaRegisterCsv(orgId),
    dataStoreRegisterCsv(orgId),
    personnelRegisterCsv(orgId),
    retentionPolicyCsv(orgId),
    retentionActionCsv(orgId),
    governanceContactsCsv(orgId),
    nomineeRegisterCsv(orgId),
    breachNoticeCsv(orgId),
    guardianConsentCsv(orgId),
    dataAuditCsv(orgId),
    crossBorderTransferCsv(orgId),
    privacyNoticeCsv(orgId),
    consentManagerEventCsv(orgId),
  ]);
  if (await hasFrameworkEntitlement(orgId, "sebi_cscrf")) {
    base.push(
      await sebiStandardsRegisterCsv(orgId),
      await sebiObligationsRegisterCsv(orgId),
      await sebiVaptRegisterCsv(orgId),
      await sebiCyberAuditRegisterCsv(orgId),
      await sebiCciFilingRegisterCsv(orgId),
      await sebiSubmissionRegisterCsv(orgId),
      await sebiSupplyChainRegisterCsv(orgId),
      await sebiExceptionRegisterCsv(orgId),
      await sebiSocEfficacyRegisterCsv(orgId),
    );
  }
  if (await hasFrameworkEntitlement(orgId, "iso_27001")) {
    base.push(
      await isoSoaRegisterCsv(orgId),
      await isoEvidenceRegisterCsv(orgId),
      await isoTraceabilityRegisterCsv(orgId),
      await isoStage1ChecklistCsv(orgId),
      await isoStage2ChecklistCsv(orgId),
      await isoRiskRegisterCsv(orgId),
      await isoAssetsRegisterCsv(orgId),
      await isoSuppliersRegisterCsv(orgId),
      await isoContinuityRegisterCsv(orgId),
      await isoVulnerabilityRegisterCsv(orgId),
      await isoAccessReviewRegisterCsv(orgId),
      await isoPoliciesRegisterCsv(orgId),
      await isoRemediationRegisterCsv(orgId),
      await isoLegalRegisterCsv(orgId),
      await isoPartiesRegisterCsv(orgId),
      await isoContextRegisterCsv(orgId),
      await isoRolesRegisterCsv(orgId),
      await isoImprovementsRegisterCsv(orgId),
      await isoChangesRegisterCsv(orgId),
      await isoMockAuditCsv(orgId),
      await isoSoaSnapshotsCsv(orgId),
      await isoObjectivesRegisterCsv(orgId),
      await isoMeasuresRegisterCsv(orgId),
      await isoMeasurementHistoryCsv(orgId),
      await isoCompetenceRegisterCsv(orgId),
      await isoCommunicationRegisterCsv(orgId),
      await isoAwarenessRegisterCsv(orgId),
      await isoAuditRegisterCsv(orgId),
      await isoNonconformityRegisterCsv(orgId),
      await isoManagementReviewRegisterCsv(orgId),
      await isoObligationRegisterCsv(orgId),
      await isoCertificationRegisterCsv(orgId),
    );
  }
  return base;
}
