// Single source of truth for the ISO/IEC 27001 workspace navigation.
// Drives both the collapsed sidebar (7 hubs) and the per-hub tab bar rendered
// by src/app/[locale]/iso/layout.tsx via <IsoHubTabs/>. Paths are locale-less
// (matches usePathname from @/i18n/navigation).

export type IsoHubTab = {
  /** English fallback label (used if a translation is missing). */
  label: string;
  /** i18n key under the `Nav` namespace — resolved at the render sites. */
  labelKey: string;
  href: string;
};

export type IsoHub = {
  key: string;
  /** English fallback label (used if a translation is missing). */
  label: string;
  /** i18n key under the `Nav` namespace — resolved at the render sites. */
  labelKey: string;
  /** Sidebar landing page for the hub. */
  href: string;
  /** Sub-nav tabs — rendered as a tab bar when there are 2 or more. */
  tabs: IsoHubTab[];
  /** Extra paths that still count as "inside this hub" for sidebar highlight. */
  extraMatch?: string[];
  /** Sidebar active only on the exact href (used for Overview). */
  exact?: boolean;
};

export const ISO_HUBS: IsoHub[] = [
  {
    key: "overview",
    label: "Overview",
    labelKey: "isoHubOverview",
    href: "/iso",
    tabs: [],
    exact: true,
  },
  {
    key: "controls",
    label: "Controls",
    labelKey: "isoHubControls",
    href: "/iso/soa",
    // SoA is itself a rich tabbed hub (Overview/Controls/Evidence/Findings/
    // Activity) — no separate hub tab bar. Evidence Register shares the hub.
    tabs: [],
    extraMatch: ["/iso/soa", "/iso/soa/snapshots", "/iso/evidence"],
  },
  {
    key: "risk",
    label: "Risk",
    labelKey: "isoHubRisk",
    href: "/iso/risks",
    tabs: [
      { label: "Register", labelKey: "isoTabRegister", href: "/iso/risks" },
      { label: "Assets", labelKey: "isoTabAssets", href: "/iso/assets" },
      {
        label: "Suppliers",
        labelKey: "isoTabSuppliers",
        href: "/iso/suppliers",
      },
      {
        label: "Continuity",
        labelKey: "isoTabContinuity",
        href: "/iso/continuity",
      },
      {
        label: "Vulnerabilities",
        labelKey: "isoTabVulnerabilities",
        href: "/iso/vulnerabilities",
      },
      {
        label: "Access reviews",
        labelKey: "isoTabAccessReviews",
        href: "/iso/access-reviews",
      },
      {
        label: "Traceability",
        labelKey: "isoTabTraceability",
        href: "/iso/traceability",
      },
    ],
  },
  {
    // Establish the ISMS — clauses 4–6 governance + planning documents.
    key: "management",
    label: "Management system",
    labelKey: "isoHubManagement",
    href: "/iso/scope",
    tabs: [
      { label: "Scope", labelKey: "isoTabScope", href: "/iso/scope" },
      {
        label: "Context & issues",
        labelKey: "isoTabContext",
        href: "/iso/context",
      },
      {
        label: "Interested parties",
        labelKey: "isoTabParties",
        href: "/iso/parties",
      },
      { label: "Roles", labelKey: "isoTabRoles", href: "/iso/roles" },
      { label: "Policies", labelKey: "isoTabPolicies", href: "/iso/policies" },
      {
        label: "Objectives",
        labelKey: "isoTabObjectives",
        href: "/iso/objectives",
      },
      { label: "Legal", labelKey: "isoTabLegal", href: "/iso/legal" },
    ],
  },
  {
    // Operate & measure — clause 7 support + clause 9 conformance/monitoring.
    key: "support",
    label: "Support & performance",
    labelKey: "isoHubSupport",
    href: "/iso/competence",
    tabs: [
      {
        label: "Competence",
        labelKey: "isoTabCompetence",
        href: "/iso/competence",
      },
      {
        label: "Communication",
        labelKey: "isoTabCommunication",
        href: "/iso/communication",
      },
      {
        label: "Awareness",
        labelKey: "isoTabAwareness",
        href: "/iso/awareness",
      },
      {
        label: "Conformance",
        labelKey: "isoTabConformance",
        href: "/iso/assessment",
      },
      {
        label: "Monitoring",
        labelKey: "isoTabMonitoring",
        href: "/iso/monitoring",
      },
    ],
  },
  {
    key: "audit",
    label: "Audit & improvement",
    labelKey: "isoHubAudit",
    href: "/iso/internal-audit",
    tabs: [
      {
        label: "Internal audit",
        labelKey: "isoTabInternalAudit",
        href: "/iso/internal-audit",
      },
      {
        label: "Management review",
        labelKey: "isoTabManagementReview",
        href: "/iso/management-review",
      },
      {
        label: "Nonconformities",
        labelKey: "isoTabNonconformities",
        href: "/iso/capa",
      },
      {
        label: "Improvement",
        labelKey: "isoTabImprovement",
        href: "/iso/improvement",
      },
      {
        label: "Remediation",
        labelKey: "isoTabRemediation",
        href: "/iso/remediation",
      },
      { label: "Changes", labelKey: "isoTabChanges", href: "/iso/changes" },
      {
        label: "Mock audit",
        labelKey: "isoTabMockAudit",
        href: "/iso/audit-sim",
      },
    ],
  },
  {
    key: "certification",
    label: "Certification",
    labelKey: "isoHubCertification",
    href: "/iso/certification",
    tabs: [
      {
        label: "Certification",
        labelKey: "isoTabCertification",
        href: "/iso/certification",
      },
      {
        label: "Trust Center",
        labelKey: "isoTabTrustCenter",
        href: "/iso/trust",
      },
      {
        label: "Obligations",
        labelKey: "isoTabObligations",
        href: "/iso/obligations",
      },
      { label: "Calendar", labelKey: "isoTabCalendar", href: "/iso/calendar" },
    ],
  },
];

const inPath = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(base + "/");

/** All paths that count as "inside" a hub (for sidebar active state). */
export function hubMatchPaths(hub: IsoHub): string[] {
  return [hub.href, ...hub.tabs.map((t) => t.href), ...(hub.extraMatch ?? [])];
}

/** The sub-nav tabs for the hub the current path belongs to, or null. */
export function activeHubTabs(pathname: string): IsoHubTab[] | null {
  const hub = ISO_HUBS.find(
    (h) => !h.exact && hubMatchPaths(h).some((p) => inPath(pathname, p)),
  );
  if (!hub || hub.tabs.length < 2) return null;
  return hub.tabs;
}
