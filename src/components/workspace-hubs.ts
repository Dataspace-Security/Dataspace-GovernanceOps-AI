// Single source of truth for the SEBI + DPDP workspace navigation, mirroring
// iso-hubs.ts. Drives both the collapsed sidebar hubs in WorkspaceShell and the
// per-hub tab bar rendered by <WorkspaceHubTabs/>. Paths are locale-less
// (matches usePathname from @/i18n/navigation). ISO keeps its own iso-hubs.ts +
// <IsoHubTabs/> so its verified workspace is untouched.

export type WorkspaceHubTab = {
  /** English fallback label (used if a translation is missing). */
  label: string;
  /** i18n key under the `Nav` namespace — resolved at the render sites. */
  labelKey: string;
  href: string;
};

export type WorkspaceHub = {
  key: string;
  label: string;
  labelKey: string;
  /** Sidebar landing page for the hub. */
  href: string;
  /** Sub-nav tabs — rendered as a tab bar when there are 2 or more. */
  tabs: WorkspaceHubTab[];
  /** Extra paths that still count as "inside this hub" for sidebar highlight. */
  extraMatch?: string[];
  /** Sidebar active only on the exact href (used for the Overview hub). */
  exact?: boolean;
  /** Sidebar hub shown only to org admins (e.g. Approvals, Board). */
  adminOnly?: boolean;
};

// SEBI CSCRF — 17 flat pages collapsed into 5 hubs (mirrors ISO's RD-9 IA).
// The per-hub tab labels reuse the existing `sebi*` Nav keys.
export const SEBI_HUBS: WorkspaceHub[] = [
  {
    key: "overview",
    label: "Overview",
    labelKey: "sebiHubOverview",
    href: "/sebi",
    tabs: [],
    exact: true,
  },
  {
    key: "assessment",
    label: "Assessment",
    labelKey: "sebiHubAssessment",
    href: "/sebi/assessment",
    tabs: [
      {
        label: "Assessment",
        labelKey: "sebiAssessment",
        href: "/sebi/assessment",
      },
      { label: "Tasks", labelKey: "sebiTasks", href: "/sebi/tasks" },
      { label: "Matrix", labelKey: "sebiMatrix", href: "/sebi/matrix" },
      { label: "Profile", labelKey: "sebiProfile", href: "/sebi/profile" },
    ],
  },
  {
    key: "compliance",
    label: "Compliance",
    labelKey: "sebiHubCompliance",
    href: "/sebi/obligations",
    tabs: [
      {
        label: "Obligations",
        labelKey: "sebiObligations",
        href: "/sebi/obligations",
      },
      { label: "Policies", labelKey: "sebiPolicies", href: "/sebi/policies" },
      { label: "Calendar", labelKey: "sebiCalendar", href: "/sebi/calendar" },
    ],
  },
  {
    key: "assurance",
    label: "Assurance",
    labelKey: "sebiHubAssurance",
    href: "/sebi/vapt",
    tabs: [
      { label: "VAPT", labelKey: "sebiVapt", href: "/sebi/vapt" },
      {
        label: "Cyber audit",
        labelKey: "sebiCyberAudit",
        href: "/sebi/cyber-audit",
      },
      {
        label: "SOC efficacy",
        labelKey: "sebiSocEfficacy",
        href: "/sebi/soc-efficacy",
      },
      {
        label: "Supply chain",
        labelKey: "sebiSupplyChain",
        href: "/sebi/supply-chain",
      },
    ],
  },
  {
    key: "reporting",
    label: "Reporting",
    labelKey: "sebiHubReporting",
    href: "/sebi/submissions",
    tabs: [
      {
        label: "Submissions",
        labelKey: "sebiSubmissions",
        href: "/sebi/submissions",
      },
      {
        label: "CCI filings",
        labelKey: "sebiCciFilings",
        href: "/sebi/cci-filings",
      },
      {
        label: "CCI workbook",
        labelKey: "sebiCciWorkbook",
        href: "/sebi/cci-workbook",
      },
      {
        label: "Exceptions",
        labelKey: "sebiExceptions",
        href: "/sebi/exceptions",
      },
      {
        label: "Incident timeline",
        labelKey: "sebiIncident",
        href: "/sebi/incident-timeline",
      },
    ],
  },
];

// DPDP / core GRC — concise top-level hubs. Governance is slimmed to the 5
// MANDATORY DPDP duties (GOV-IA, see docs/GOVERNANCE-IA.md); records-of-
// processing & inventory move to the Records hub; assurance surfaces (Evidence,
// Monitoring, Regulatory) move to Audit & Trust. Approvals + Board stay admin-only.
export const DPDP_HUBS: WorkspaceHub[] = [
  {
    key: "overview",
    label: "Mission Control",
    labelKey: "missionControl",
    href: "/dashboard",
    tabs: [],
    exact: true,
  },
  {
    key: "controls",
    label: "Controls",
    labelKey: "controls",
    // Board moved onto assessment detail; this route redirects there.
    href: "/controls",
    tabs: [],
  },
  {
    key: "compliance",
    label: "Assessments",
    labelKey: "assessments",
    href: "/compliance",
    tabs: [
      { label: "Assessments", labelKey: "assessments", href: "/compliance" },
    ],
  },
  {
    key: "governance",
    label: "Governance",
    labelKey: "governance",
    href: "/governance",
    // Legacy all-modules card view — keep it homed under Governance for sidebar
    // highlight (the landing href is exact now that the hub owns tabs).
    extraMatch: ["/governance/workspace"],
    tabs: [
      {
        label: "Assessment",
        labelKey: "governance",
        href: "/governance",
      },
      {
        label: "Overview",
        labelKey: "overview",
        href: "/governance/overview",
      },
      { label: "Data Requests", labelKey: "dpr", href: "/governance/dpr" },
      { label: "Notice", labelKey: "notice", href: "/governance/notice" },
      { label: "Consent", labelKey: "consent", href: "/governance/consent" },
      {
        label: "Consent Mgr",
        labelKey: "consentManager",
        href: "/governance/consent-manager",
      },
      {
        label: "Processors",
        labelKey: "processors",
        href: "/governance/processors",
      },
      { label: "Breach", labelKey: "breach", href: "/governance/incidents" },
      {
        label: "Retention",
        labelKey: "retention",
        href: "/governance/retention",
      },
    ],
  },
  {
    // Records of processing & inventory (relocated from Governance).
    key: "records",
    label: "Records",
    labelKey: "records",
    href: "/governance/dpia",
    tabs: [
      { label: "DPIA", labelKey: "dpia", href: "/governance/dpia" },
      {
        label: "Data Stores",
        labelKey: "dataStores",
        href: "/governance/data-stores",
      },
      {
        label: "Personnel",
        labelKey: "personnel",
        href: "/governance/personnel",
      },
      { label: "Regions", labelKey: "regions", href: "/governance/regions" },
      {
        label: "Contacts",
        labelKey: "contacts",
        href: "/governance/contacts",
      },
      { label: "Children", labelKey: "children", href: "/governance/children" },
      { label: "SDF", labelKey: "sdf", href: "/governance/sdf" },
      {
        label: "Transfers",
        labelKey: "transfers",
        href: "/governance/transfers",
      },
    ],
  },
  {
    key: "audit",
    label: "Audit & Trust",
    labelKey: "dpdpHubAuditTrust",
    href: "/audit-readiness",
    tabs: [
      {
        label: "Audit Readiness",
        labelKey: "auditReadiness",
        href: "/audit-readiness",
      },
      { label: "Trust Center", labelKey: "trustCenter", href: "/trust" },
      { label: "Insights", labelKey: "insights", href: "/reports" },
      { label: "Evidence", labelKey: "evidence", href: "/governance/evidence" },
      {
        label: "Monitoring",
        labelKey: "monitoring",
        href: "/governance/monitoring",
      },
      {
        label: "Regulatory",
        labelKey: "regulatory",
        href: "/governance/regulatory",
      },
    ],
  },
  {
    key: "action",
    label: "Action Center",
    labelKey: "actionCenter",
    href: "/action-center",
    tabs: [],
  },
  // {
  //   key: "approvals",
  //   label: "Approvals",
  //   labelKey: "approvals",
  //   href: "/approvals",
  //   tabs: [],
  //   adminOnly: true,
  // },
  // {
  //   key: "board",
  //   label: "Board",
  //   labelKey: "board",
  //   href: "/board",
  //   tabs: [],
  //   adminOnly: true,
  // },
];

const inPath = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(base + "/");

/** All paths that count as "inside" a hub (for sidebar active state). */
export function hubMatchPaths(hub: WorkspaceHub): string[] {
  return [hub.href, ...hub.tabs.map((t) => t.href), ...(hub.extraMatch ?? [])];
}

/**
 * The hub a path belongs to — the LONGEST matching href wins, so a broad
 * landing href (e.g. "/governance") doesn't swallow sibling sub-hub paths
 * ("/governance/evidence" → Audit & Trust, "/governance/dpia" → Records). A
 * hub's landing href matches exactly when the hub owns tabs (or is marked
 * exact); a tab-less hub's href matches its whole subtree.
 */
export function hubForPath(
  hubs: WorkspaceHub[],
  pathname: string,
): WorkspaceHub | null {
  let best: WorkspaceHub | null = null;
  let bestLen = -1;
  for (const h of hubs) {
    const landingExact = h.exact === true || h.tabs.length > 0;
    const entries: { href: string; exact: boolean }[] = [
      { href: h.href, exact: landingExact },
      ...h.tabs.map((t) => ({ href: t.href, exact: false })),
      ...(h.extraMatch ?? []).map((p) => ({ href: p, exact: false })),
    ];
    for (const e of entries) {
      const hit = e.exact ? pathname === e.href : inPath(pathname, e.href);
      if (hit && e.href.length > bestLen) {
        best = h;
        bestLen = e.href.length;
      }
    }
  }
  return best;
}

function activeTabs(
  hubs: WorkspaceHub[],
  pathname: string,
): WorkspaceHubTab[] | null {
  const hub = hubForPath(hubs, pathname);
  if (!hub || hub.exact || hub.tabs.length < 2) return null;
  return hub.tabs;
}

/**
 * The sub-nav tabs for the SEBI or DPDP hub the current path belongs to, or
 * null. ISO is intentionally excluded — it renders its own <IsoHubTabs/>.
 */
export function activeHubTabsForPath(
  pathname: string,
): WorkspaceHubTab[] | null {
  if (inPath(pathname, "/sebi")) return activeTabs(SEBI_HUBS, pathname);
  if (inPath(pathname, "/iso")) return null;
  return activeTabs(DPDP_HUBS, pathname);
}

/** aria-label key (Nav namespace) for the section nav, by workspace. */
export function sectionNavKey(pathname: string): string {
  return inPath(pathname, "/sebi") ? "sebiSectionNav" : "dpdpSectionNav";
}
