// Pure internal-audit report lib (clause 9.2) — no DB/auth imports. Assembles a
// formal internal ISMS audit report from a single audit, its programme and its
// findings (the data the internal-audit register already holds). The
// deterministic builder is the source of truth; an LLM may only refine the
// prose of each section body (see ai.ts draftInternalAuditReport). The
// conclusion is derived strictly from the finding counts — never invented.

export type IaReportFindingInput = {
  type: string;
  controlCode: string | null;
  description: string;
  correction: string | null;
  rootCause: string | null;
  action: string | null;
  ownerRole: string | null;
  dueDate: string | null;
  status: string;
};

export type IaReportInput = {
  orgName: string;
  auditTitle: string;
  scope: string;
  criteria: string | null;
  auditorName: string | null;
  conductedDate: string | null;
  auditStatus: string;
  programmeYear: number | null;
  programmeObjective: string | null;
  findings: IaReportFindingInput[];
};

export type IaReportSummary = {
  total: number;
  major: number;
  minor: number;
  observations: number;
  opportunities: number;
  /** Findings not yet verified/closed (open corrective actions). */
  open: number;
  /** Findings verified or closed. */
  closed: number;
};

export type IaReportSection = { key: string; heading: string; body: string };
export type IaReport = {
  title: string;
  summary: IaReportSummary;
  conclusion: string;
  sections: IaReportSection[];
  findings: IaReportFindingInput[];
};

const TYPE_LABEL: Record<string, string> = {
  major: "Major nonconformity",
  minor: "Minor nonconformity",
  observation: "Observation",
  opportunity: "Opportunity for improvement",
};

export const iaTypeLabel = (t: string): string => TYPE_LABEL[t] ?? t;

const isClosed = (s: string) => s === "verified" || s === "closed";

export function iaFindingSummary(
  findings: IaReportFindingInput[],
): IaReportSummary {
  let major = 0;
  let minor = 0;
  let observations = 0;
  let opportunities = 0;
  let closed = 0;
  for (const f of findings) {
    if (f.type === "major") major++;
    else if (f.type === "minor") minor++;
    else if (f.type === "observation") observations++;
    else if (f.type === "opportunity") opportunities++;
    if (isClosed(f.status)) closed++;
  }
  return {
    total: findings.length,
    major,
    minor,
    observations,
    opportunities,
    open: findings.length - closed,
    closed,
  };
}

/** Audit conclusion derived strictly from the finding counts (clause 9.2.2). */
export function iaConclusion(s: IaReportSummary): string {
  if (s.major > 0) {
    return `The ISMS does not yet fully conform to the audit criteria: ${s.major} major nonconformity(ies) were raised and require corrective action with re-verification before the management system can be recommended for certification. ${s.minor} minor nonconformity(ies) were also raised.`;
  }
  if (s.minor > 0) {
    return `The ISMS broadly conforms to the audit criteria. No major nonconformities were raised; ${s.minor} minor nonconformity(ies) were identified and are subject to corrective action. ${s.observations} observation(s) and ${s.opportunities} opportunity(ies) for improvement were noted.`;
  }
  if (s.total > 0) {
    return `The ISMS conforms to the audit criteria; no nonconformities were raised. ${s.observations} observation(s) and ${s.opportunities} opportunity(ies) for improvement were noted for continual improvement.`;
  }
  return "The ISMS conforms to the audit criteria; no nonconformities, observations or opportunities were recorded for this audit.";
}

/** Deterministic internal audit report, grounded strictly in the supplied facts. */
export function internalAuditReportFallback(i: IaReportInput): IaReport {
  const org = i.orgName.trim() || "The organisation";
  const summary = iaFindingSummary(i.findings);
  const conclusion = iaConclusion(summary);
  const programme = i.programmeYear
    ? `the ${i.programmeYear} internal audit programme`
    : "the internal audit programme";

  const sections: IaReportSection[] = [
    {
      key: "introduction",
      heading: "1. Introduction",
      body: `This internal audit report documents the results of an internal audit of the Information Security Management System (ISMS) operated by ${org}, conducted under ${programme} in conformity with ISO/IEC 27001:2022 clause 9.2.${
        i.conductedDate
          ? ` The audit was carried out on ${i.conductedDate}.`
          : ""
      }${
        i.auditorName
          ? ` It was led by ${i.auditorName}, who is impartial to the area audited.`
          : ""
      } The audit is currently at the "${i.auditStatus}" stage.`,
    },
    {
      key: "objective_scope",
      heading: "2. Objective & scope",
      body:
        (i.programmeObjective?.trim()
          ? `Programme objective: ${i.programmeObjective.trim()} `
          : "") +
        `This audit covered: ${i.scope.trim() || "the defined ISMS scope"}.`,
    },
    {
      key: "criteria",
      heading: "3. Audit criteria & method",
      body: `The audit was conducted against ${
        i.criteria?.trim() ||
        "ISO/IEC 27001:2022, the ISMS policies and procedures, and the Statement of Applicability"
      }. Evidence was gathered through document review, interview and sampling, and evaluated for conformity and effectiveness.`,
    },
    {
      key: "results",
      heading: "4. Summary of results",
      body: `${summary.total} finding(s) were recorded: ${summary.major} major nonconformity(ies), ${summary.minor} minor nonconformity(ies), ${summary.observations} observation(s) and ${summary.opportunities} opportunity(ies) for improvement. ${summary.open} finding(s) remain open and ${summary.closed} have been verified or closed.`,
    },
    {
      key: "conclusion",
      heading: "5. Conclusion",
      body: conclusion,
    },
  ];

  return {
    title: `Internal audit report — ${i.auditTitle.trim() || "ISMS audit"}`,
    summary,
    conclusion,
    sections,
    findings: i.findings,
  };
}
