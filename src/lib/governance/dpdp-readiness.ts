/**
 * DPDP Act 2023 mandatory-obligations readiness (GOV-8/GOV-9). Pure + testable:
 * given a snapshot of what's configured, return one status row per duty a Data
 * Fiduciary must discharge. Universal duties are always present; conditional
 * duties (§9 children, §10 SDF, §16 cross-border) appear only when the org's
 * profile triggers them. No DB here — the query layer feeds the booleans.
 */

export type ObligationStatus = "ok" | "gap" | "not_configured";

export type DpdpObligation = {
  key: string;
  /** DPDP section reference, e.g. "§8(6)". */
  section: string;
  label: string;
  status: ObligationStatus;
  detail: string;
  href: string;
  /** True for profile-gated duties (only shown when applicable). */
  conditional?: boolean;
};

export type ReadinessInput = {
  // Universal duties
  noticePublished: boolean;
  consentConfigured: boolean;
  processorsTracked: boolean;
  dpaGaps: number;
  retentionConfigured: boolean;
  breachOverdue: number;
  dsrIntakeLive: boolean;
  dpoDesignated: boolean;
  grievanceOfficer: boolean;
  nominationOffered: boolean;
  // Conditional triggers + their configured-state
  processesChildren: boolean;
  childrensConfigured: boolean;
  likelySDF: boolean;
  sdfConfigured: boolean;
  crossBorder: boolean;
  crossBorderConfigured: boolean;
};

const flag = (
  ok: boolean,
  okDetail: string,
  gapDetail: string,
  status: ObligationStatus = "gap",
): { status: ObligationStatus; detail: string } =>
  ok ? { status: "ok", detail: okDetail } : { status, detail: gapDetail };

/** One status row per DPDP duty; conditional rows included only when triggered. */
export function dpdpObligations(i: ReadinessInput): DpdpObligation[] {
  const obs: DpdpObligation[] = [
    {
      key: "notice",
      section: "§5",
      label: "Itemised notice published",
      href: "/governance/notice",
      ...flag(
        i.noticePublished,
        "Itemised §5 notice published",
        "Publish the itemised §5 notice (data & purposes, rights, grievance)",
      ),
    },
    {
      key: "consent",
      section: "§6",
      label: "Consent recorded",
      href: "/governance/consent",
      ...flag(
        i.consentConfigured,
        "Consent purposes defined",
        "Define your consent purposes",
        "not_configured",
      ),
    },
    {
      key: "processors",
      section: "§8(2)",
      label: "Processor contracts (DPA)",
      href: "/governance/processors",
      ...flag(
        !i.processorsTracked || i.dpaGaps === 0,
        !i.processorsTracked
          ? "No processors engaged"
          : "All processor DPAs in order",
        `${i.dpaGaps} processor DPA${i.dpaGaps === 1 ? "" : "s"} need attention`,
      ),
    },
    {
      key: "breach",
      section: "§8(6)",
      label: "Breach notification ready",
      href: "/governance/incidents",
      ...flag(
        i.breachOverdue === 0,
        "No overdue breach notifications",
        `${i.breachOverdue} breach notification${i.breachOverdue === 1 ? "" : "s"} overdue`,
      ),
    },
    {
      key: "retention",
      section: "§8(7)",
      label: "Retention policy set",
      href: "/governance/retention",
      ...flag(
        i.retentionConfigured,
        "Retention policy in place",
        "Set at least one retention policy",
      ),
    },
    {
      key: "dsr",
      section: "§11–14",
      label: "Data-request intake live",
      href: "/governance/dpr",
      ...flag(
        i.dsrIntakeLive,
        "Data principals can file requests",
        "Enable the data-request intake",
      ),
    },
    {
      key: "dpo",
      section: "§8",
      label: "DPO / contact designated",
      href: "/governance/contacts",
      ...flag(
        i.dpoDesignated,
        "Contact published",
        "Publish a contact who answers principals' questions",
        "not_configured",
      ),
    },
    {
      key: "grievance",
      section: "§13",
      label: "Grievance officer set",
      href: "/governance/contacts",
      ...flag(
        i.grievanceOfficer,
        "Grievance redressal in place",
        "Designate a grievance officer & escalation ladder",
        "not_configured",
      ),
    },
    {
      key: "nomination",
      section: "§14",
      label: "Nomination offered",
      href: "/governance/contacts",
      ...flag(
        i.nominationOffered,
        "Principals can nominate",
        "Offer the right to nominate",
        "not_configured",
      ),
    },
  ];

  if (i.processesChildren) {
    obs.push({
      key: "children",
      section: "§9",
      conditional: true,
      label: "Children's-data safeguards",
      href: "/governance/children",
      ...flag(
        i.childrensConfigured,
        "Parental-consent flow in place",
        "Verifiable parental consent + no tracking of children",
        "not_configured",
      ),
    });
  }
  if (i.likelySDF) {
    obs.push({
      key: "sdf",
      section: "§10",
      conditional: true,
      label: "Significant Data Fiduciary duties",
      href: "/governance/sdf",
      ...flag(
        i.sdfConfigured,
        "DPO + independent audit + periodic DPIA",
        "Appoint a DPO, independent auditor & periodic DPIA",
        "not_configured",
      ),
    });
  }
  if (i.crossBorder) {
    obs.push({
      key: "crossborder",
      section: "§16",
      conditional: true,
      label: "Cross-border transfers mapped",
      href: "/governance/transfers",
      ...flag(
        i.crossBorderConfigured,
        "Transfer destinations recorded",
        "Record transfer destinations & basis",
      ),
    });
  }
  return obs;
}

export type ReadinessSummary = {
  total: number;
  ok: number;
  gaps: number;
  notConfigured: number;
  /** gaps + notConfigured — the count of duties still needing attention. */
  open: number;
};

export function summarizeReadiness(obs: DpdpObligation[]): ReadinessSummary {
  const gaps = obs.filter((o) => o.status === "gap").length;
  const notConfigured = obs.filter((o) => o.status === "not_configured").length;
  return {
    total: obs.length,
    ok: obs.filter((o) => o.status === "ok").length,
    gaps,
    notConfigured,
    open: gaps + notConfigured,
  };
}
