"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useSession, signOut } from "next-auth/react";
import {
  LayoutDashboard,
  ListChecks,
  Shield,
  ClipboardCheck,
  Target,
  CheckSquare,
  Users,
  CreditCard,
  Settings,
  Presentation,
  Menu,
  X,
  ChevronDown,
  User,
  LogOut,
  ShieldCheck,
  Landmark,
  LayoutGrid,
  Send,
  ScrollText,
  AlertTriangle,
  ChevronsLeft,
  ChevronsRight,
  Building2,
  Layers,
  Award,
  GraduationCap,
  FolderArchive,
} from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn, hasRole, homePathForRole } from "@/lib/utils";
import { NotificationBell } from "./NotificationBell";
import { ISO_HUBS, hubMatchPaths } from "./iso-hubs";
import { BrandLogo } from "./BrandLogo";
import {
  SEBI_HUBS,
  DPDP_HUBS,
  hubMatchPaths as wsHubMatchPaths,
  hubForPath,
} from "./workspace-hubs";
import { WorkspaceHubTabs } from "./WorkspaceHubTabs";
import { TrialBanner } from "./TrialBanner";
import { useTrialInfo } from "@/lib/use-trial";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  show: boolean;
  /** Match the route exactly (so a workspace root isn't "active" on its sub-pages). */
  exact?: boolean;
  /** Extra path prefixes that also count as active (e.g. a hub's sub-pages). */
  match?: string[];
  /** Precomputed active state — overrides href/match (used for DPDP hubs whose
   * paths share the /governance prefix and need longest-match resolution). */
  active?: boolean;
};

const ISO_HUB_ICON: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  overview: ShieldCheck,
  controls: ScrollText,
  risk: AlertTriangle,
  management: Layers,
  support: GraduationCap,
  audit: ClipboardCheck,
  certification: Award,
};

const SEBI_HUB_ICON: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  overview: Landmark,
  assessment: ClipboardCheck,
  compliance: ScrollText,
  assurance: ShieldCheck,
  reporting: Send,
};

const DPDP_HUB_ICON: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  overview: LayoutDashboard,
  controls: ListChecks,
  governance: Shield,
  records: FolderArchive,
  audit: ClipboardCheck,
  action: Target,
  approvals: CheckSquare,
  board: Presentation,
};

type NavGroup = { label?: string; items: NavItem[] };

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const { data: session } = useSession();
  const user = session?.user;
  const isAdmin = user ? hasRole(user.role, "ADMIN") : false;
  const isConsultant =
    user?.role === "CONSULTANT" || user?.role === "SUPER_ADMIN";
  // A pure consultant (not a Super Admin) has no own-org framework workspace —
  // they only operate the consultant workspace and per-client delivery, so the
  // framework launcher + DPDP/SEBI workspace nav are hidden for them (S43).
  const isPureConsultant = user?.role === "CONSULTANT";
  // An external auditor is read-only and lives entirely in the /auditor portal —
  // no framework launcher, no member workspace, no platform admin nav.
  const isAuditor = user?.role === "EXTERNAL_AUDITOR";

  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  // Desktop sidebar collapse (hide nav), persisted across reloads.
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    // Hydrate the persisted preference on mount (kept in an effect so SSR
    // renders the expanded default and avoids a hydration mismatch).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsed(window.localStorage.getItem("sidebarCollapsed") === "1");
  }, []);
  const toggleCollapsed = () =>
    setCollapsed((v) => {
      const next = !v;
      if (typeof window !== "undefined") {
        window.localStorage.setItem("sidebarCollapsed", next ? "1" : "0");
      }
      return next;
    });

  // Which framework's workspace are we in? The sidebar's primary section
  // changes to match — SEBI routes show the SEBI nav, everything else shows the
  // DPDP / core GRC nav. The launcher (/frameworks) shows no framework section.
  const inSebi = pathname === "/sebi" || pathname.startsWith("/sebi/");
  const inIso = pathname === "/iso" || pathname.startsWith("/iso/");
  const inLauncher =
    pathname === "/frameworks" || pathname.startsWith("/frameworks/");
  // Platform-wide routes (framework-agnostic) — show only the Frameworks +
  // Platform sections, not a framework's workspace nav.
  const inPlatform = [
    "/admin",
    "/billing",
    "/consultant",
    "/auditor",
    "/account",
    "/group",
  ].some((p) => pathname === p || pathname.startsWith(p + "/"));
  const showFrameworkGroup =
    !inLauncher && !inPlatform && !isPureConsultant && !isAuditor;
  // Active workspace context, shown in the top bar.
  const workspaceLabel = isAuditor
    ? t("auditorPortal")
    : inLauncher
      ? t("frameworks")
      : inSebi
        ? t("sebiCscrf")
        : inIso
          ? t("isoWorkspace")
          : inPlatform
            ? t("platform")
            : t("dpdpWorkspace");

  // DPDP / core GRC workspace — concise hubs (see workspace-hubs.ts). Governance
  // and Audit & Trust carry a <WorkspaceHubTabs/> bar; Approvals + Board are
  // admin-only.
  // Longest-prefix active hub for the DPDP set — several hubs share the
  // "/governance" prefix (Governance/Records/Audit), so a plain startsWith would
  // light up more than one. hubForPath resolves to the single owning hub.
  const dpdpActiveKey = hubForPath(DPDP_HUBS, pathname)?.key ?? null;
  const dpdpItems: NavItem[] = DPDP_HUBS.map((h) => ({
    href: h.href,
    label: t(h.labelKey),
    icon: DPDP_HUB_ICON[h.key] ?? LayoutDashboard,
    show: h.adminOnly ? isAdmin : true,
    active: h.key === dpdpActiveKey,
  }));

  // SEBI CSCRF workspace — 17 pages collapsed into 5 hubs (see workspace-hubs.ts).
  // Each hub's sub-pages are reached via the <WorkspaceHubTabs/> bar.
  const sebiItems: NavItem[] = SEBI_HUBS.map((h) => ({
    href: h.href,
    label: t(h.labelKey),
    icon: SEBI_HUB_ICON[h.key] ?? Landmark,
    show: true,
    exact: h.exact,
    match: h.exact ? undefined : wsHubMatchPaths(h),
  }));

  // ISO/IEC 27001:2022 workspace — collapsed into 7 hubs (see iso-hubs.ts).
  // Each hub's sub-pages are reached via the <IsoHubTabs/> bar (iso/layout.tsx).
  const isoItems: NavItem[] = ISO_HUBS.map((h) => ({
    href: h.href,
    label: t(h.labelKey),
    icon: ISO_HUB_ICON[h.key] ?? ShieldCheck,
    show: true,
    exact: h.exact,
    match: h.exact ? undefined : hubMatchPaths(h),
  }));

  // Platform-wide (framework-agnostic) — shown in every workspace, role-gated.
  const platformItems: NavItem[] = [
    {
      href: "/consultant",
      label: t("consultant"),
      icon: Users,
      show: isConsultant,
    },
    // Option B — multi-entity Group oversight. Hidden: Enterprise-only feature,
    // page shows upsell gate. Uncomment when group oversight is ready.
    // { href: "/group", label: t("group"), icon: Building2, show: isAdmin },
    { href: "/billing", label: t("billing"), icon: CreditCard, show: isAdmin },
    { href: "/admin", label: t("admin"), icon: Settings, show: isAdmin },
  ];

  // External auditors get a single read-only portal entry — the per-framework
  // links live on the /auditor home page (which knows their AuditorScope rows).
  const auditorItems: NavItem[] = [
    {
      href: "/auditor",
      label: t("auditorPortal"),
      icon: ClipboardCheck,
      show: isAuditor,
    },
  ];

  const rawGroups: (NavGroup | null)[] = isAuditor
    ? [{ label: t("auditorPortal"), items: auditorItems }]
    : [
        {
          items: [
            {
              href: "/frameworks",
              label: t("frameworks"),
              icon: LayoutGrid,
              show: !isPureConsultant,
            },
          ],
        },
        showFrameworkGroup
          ? {
              label: inSebi
                ? t("sebiCscrf")
                : inIso
                  ? t("isoWorkspace")
                  : t("dpdpWorkspace"),
              items: inSebi ? sebiItems : inIso ? isoItems : dpdpItems,
            }
          : null,
        { label: t("platform"), items: platformItems },
      ];
  const groups: NavGroup[] = rawGroups
    .filter((g): g is NavGroup => g !== null)
    .map((g) => ({ ...g, items: g.items.filter((i) => i.show) }))
    .filter((g) => g.items.length > 0);

  const isActive = (item: NavItem) => {
    if (item.active !== undefined) return item.active;
    if (item.exact) return pathname === item.href;
    const paths = item.match ?? [item.href];
    return paths.some((p) => pathname === p || pathname.startsWith(p + "/"));
  };

  const initials = (user?.name ?? user?.email ?? "U")
    .split(/[\s@.()]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");

  const { isTrialing, daysRemaining, expired, endsAt, planKey, planPurchased } =
    useTrialInfo();

  // `iconOnly` collapses the desktop nav to an icon rail (mobile drawer always
  // shows full labels).
  const renderNav = (iconOnly: boolean) => (
    <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-2 py-4">
      {groups.map((group, gi) => (
        <div
          key={group.label ?? `group-${gi}`}
          className="flex flex-col gap-0.5"
        >
          {group.label && !iconOnly && (
            <p className="text-muted-foreground mb-1 px-3 text-[10px] font-semibold tracking-wider uppercase">
              {group.label}
            </p>
          )}
          {group.items.map((item) => {
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setDrawer(false)}
                aria-current={active ? "page" : undefined}
                title={iconOnly ? item.label : undefined}
                className={cn(
                  "flex items-center rounded-lg text-[13px] transition",
                  iconOnly ? "justify-center px-2 py-2.5" : "gap-3 px-3 py-2",
                  active
                    ? "bg-sidebar-active text-foreground font-semibold"
                    : "text-foreground/80 hover:bg-surface-muted font-medium",
                )}
              >
                <item.icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active ? "text-primary" : "text-muted-foreground",
                  )}
                />
                {!iconOnly && item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  const renderBrand = (compact: boolean) => (
    <Link
      href={homePathForRole(user?.role)}
      className={cn(
        "text-sidebar-foreground flex h-[var(--topbar-height)] shrink-0 items-center font-extrabold",
        compact ? "justify-center px-0" : "gap-2 px-5",
      )}
      onClick={() => setDrawer(false)}
    >
      <BrandLogo alt="Dataspace GovernanceOps AI" />
    </Link>
  );

  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden">
      {isAdmin && !planPurchased && (
        <TrialBanner
          show={isTrialing}
          daysRemaining={daysRemaining}
          expired={expired}
          endsAt={endsAt}
          planKey={planKey}
        />
      )}
      {/* Full-width aubergine context band — workspace identity strip */}
      <header className="bg-band text-band-foreground border-band-border sticky top-0 z-40 flex h-[var(--topbar-height)] shrink-0 items-center gap-2 border-b px-3 sm:gap-3 sm:px-4">
        {/* Mobile menu */}
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setDrawer(true)}
          className="text-band-foreground rounded-btn p-2 transition hover:bg-white/10 md:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Brand */}
        <Link
          href={homePathForRole(user?.role)}
          className="flex shrink-0 items-center gap-2 font-extrabold"
        >
          <span className="bg-primary text-primary-foreground grid h-8 w-8 shrink-0 place-items-center rounded-lg">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="hidden text-sm sm:inline">GovernanceOps AI</span>
        </Link>

        {/* Active workspace context */}
        <span
          className="bg-band-border mx-1 hidden h-5 w-px md:block"
          aria-hidden="true"
        />
        <span className="hidden shrink-0 items-center gap-1.5 text-sm font-semibold md:inline-flex">
          {workspaceLabel}
        </span>

        {/* Spacer pushes the action region to the right */}
        <div className="flex-1" />

        {/* Action region: notifications · profile */}
        <NotificationBell onBand />

        {/* Profile */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenu((v) => !v)}
            aria-expanded={menu}
            className="border-band-border flex items-center gap-2 rounded-full border py-1 pr-2 pl-1 transition hover:bg-white/10"
          >
            <span className="bg-primary text-primary-foreground grid h-7 w-7 place-items-center rounded-full text-xs font-bold">
              {initials}
            </span>
            <ChevronDown className="text-band-muted h-4 w-4" />
          </button>
          {menu && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setMenu(false)}
              />
              <div className="rounded-card border-border bg-card text-foreground shadow-lift absolute right-0 z-20 mt-2 w-56 overflow-hidden border">
                <div className="border-border border-b px-4 py-3">
                  <p className="truncate text-sm font-semibold">
                    {user?.name ?? user?.email}
                  </p>
                  <p className="text-muted-foreground truncate text-xs">
                    {user?.email}
                  </p>
                </div>
                <Link
                  href="/account"
                  onClick={() => setMenu(false)}
                  className="text-foreground hover:bg-surface-muted flex items-center gap-2.5 px-4 py-2.5 text-sm transition"
                >
                  <User className="text-muted-foreground h-4 w-4" />
                  {t("account")}
                </Link>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/login" })}
                  className="border-border text-foreground hover:bg-surface-muted flex w-full items-center gap-2.5 border-t px-4 py-2.5 text-left text-sm transition"
                >
                  <LogOut className="text-muted-foreground h-4 w-4" />
                  {t("logout")}
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      {/* Sidebar + content row */}
      <div className="flex min-h-0 flex-1">
        {/* Sidebar (desktop) — sticky under the band, collapses to an icon rail */}
        <aside
          className={cn(
            "bg-sidebar border-sidebar-border hidden min-h-0 shrink-0 flex-col border-r md:flex",
            collapsed ? "w-[68px]" : "w-[var(--sidebar-width)]",
          )}
        >
          <div
            className={cn(
              "flex h-11 shrink-0 items-center",
              collapsed ? "justify-center" : "justify-end px-2",
            )}
          >
            <button
              type="button"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={toggleCollapsed}
              className="text-muted-foreground hover:bg-surface-muted hover:text-foreground rounded-btn p-2"
            >
              {collapsed ? (
                <ChevronsRight className="h-5 w-5" />
              ) : (
                <ChevronsLeft className="h-5 w-5" />
              )}
            </button>
          </div>
          {renderNav(collapsed)}
        </aside>

        {/* Mobile drawer (always full labels) */}
        {drawer && (
          <div className="fixed inset-0 z-50 md:hidden">
            <div
              className="absolute inset-0 bg-black/50"
              onClick={() => setDrawer(false)}
            />
            <div className="bg-sidebar border-sidebar-border absolute inset-y-0 left-0 flex w-64 flex-col border-r">
              <div className="flex items-center justify-between pr-3">
                {renderBrand(false)}
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={() => setDrawer(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderNav(false)}
            </div>
          </div>
        )}

        {/* Content column — pages that need scroll own it (e.g. admin right pane).
            Outer main does not scroll so nested side rails can stay fixed. */}
        <main
          id="main"
          className="bg-surface-muted flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
        >
          <WorkspaceHubTabs />
          {/* Compact section padding in the app shell — marketing pages keep
              the large --section-pad from the layout theme tokens. */}
          <div className="min-h-0 flex-1 overflow-y-auto [--section-pad:1.5rem] sm:[--section-pad:1.75rem]">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
