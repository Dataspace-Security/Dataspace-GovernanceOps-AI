"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useSession, signOut } from "next-auth/react";
import { PoweredBy } from "@/components/PoweredBy";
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
  ChevronRight,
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
  Layers,
  Award,
  GraduationCap,
  FolderArchive,
  Lock,
  LineChart,
} from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn, hasRole, homePathForRole } from "@/lib/utils";
import { frameworkWorkspacePath } from "@/lib/framework-catalog";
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

type FwKey = "dpdp" | "sebi_cscrf" | "iso_27001";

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

const FW_ICON: Record<FwKey, React.ComponentType<{ className?: string }>> = {
  dpdp: Lock,
  sebi_cscrf: LineChart,
  iso_27001: ShieldCheck,
};

const FW_ORDER: FwKey[] = ["dpdp", "sebi_cscrf", "iso_27001"];
const SIDEBAR_FW_KEY = "sidebarFwOpen";

function pathInFramework(pathname: string): FwKey | null {
  if (pathname === "/sebi" || pathname.startsWith("/sebi/"))
    return "sebi_cscrf";
  if (pathname === "/iso" || pathname.startsWith("/iso/")) return "iso_27001";
  // DPDP / core GRC workspace routes (not launcher / platform).
  const platform = [
    "/admin",
    "/billing",
    "/consultant",
    "/auditor",
    "/account",
    "/group",
    "/frameworks",
  ];
  if (platform.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return null;
  }
  // Everything else in the workspace chrome is DPDP-core when entitled.
  return "dpdp";
}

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
  // Active/owned frameworks for the accordion (defaults to DPDP until fetch).
  const [entitled, setEntitled] = useState<FwKey[]>(["dpdp"]);
  // Which framework accordion is expanded — one at a time. Survives Billing/Admin.
  const [openFw, setOpenFw] = useState<FwKey | null>(null);

  useEffect(() => {
    // Hydrate persisted prefs on mount (effect avoids SSR hydration mismatch).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsed(window.localStorage.getItem("sidebarCollapsed") === "1");
    const saved = window.localStorage.getItem(SIDEBAR_FW_KEY);
    if (saved === "dpdp" || saved === "sebi_cscrf" || saved === "iso_27001") {
      setOpenFw(saved);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/frameworks/entitled", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { frameworks?: string[] } | null) => {
        if (cancelled || !d?.frameworks) return;
        const keys = FW_ORDER.filter((k) => d.frameworks!.includes(k));
        if (keys.length) setEntitled(keys);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // When navigating into a framework workspace, open that accordion.
  useEffect(() => {
    const fromPath = pathInFramework(pathname);
    if (!fromPath) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpenFw(fromPath);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(SIDEBAR_FW_KEY, fromPath);
    }
  }, [pathname]);

  const toggleCollapsed = () =>
    setCollapsed((v) => {
      const next = !v;
      if (typeof window !== "undefined") {
        window.localStorage.setItem("sidebarCollapsed", next ? "1" : "0");
      }
      return next;
    });

  const toggleFw = (key: FwKey) => {
    setOpenFw((cur) => {
      const next = cur === key ? null : key;
      if (typeof window !== "undefined") {
        if (next) window.localStorage.setItem(SIDEBAR_FW_KEY, next);
        else window.localStorage.removeItem(SIDEBAR_FW_KEY);
      }
      return next;
    });
  };

  const inSebi = pathname === "/sebi" || pathname.startsWith("/sebi/");
  const inIso = pathname === "/iso" || pathname.startsWith("/iso/");
  const inLauncher =
    pathname === "/frameworks" || pathname.startsWith("/frameworks/");
  const inPlatform = [
    "/admin",
    "/billing",
    "/consultant",
    "/auditor",
    "/account",
    "/group",
  ].some((p) => pathname === p || pathname.startsWith(p + "/"));

  // Keep framework accordion visible on Billing / Admin / launcher — only hide
  // for auditors and pure consultants who have no own-org workspaces.
  const showFrameworkAccordions = !isPureConsultant && !isAuditor;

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

  const dpdpActiveKey = hubForPath(DPDP_HUBS, pathname)?.key ?? null;
  const dpdpItems: NavItem[] = DPDP_HUBS.map((h) => ({
    href: h.href,
    label: t(h.labelKey),
    icon: DPDP_HUB_ICON[h.key] ?? LayoutDashboard,
    show: h.adminOnly ? isAdmin : true,
    active: h.key === dpdpActiveKey,
  }));

  const sebiItems: NavItem[] = SEBI_HUBS.map((h) => ({
    href: h.href,
    label: t(h.labelKey),
    icon: SEBI_HUB_ICON[h.key] ?? Landmark,
    show: true,
    exact: h.exact,
    match: h.exact ? undefined : wsHubMatchPaths(h),
  }));

  const isoItems: NavItem[] = ISO_HUBS.map((h) => ({
    href: h.href,
    label: t(h.labelKey),
    icon: ISO_HUB_ICON[h.key] ?? ShieldCheck,
    show: true,
    exact: h.exact,
    match: h.exact ? undefined : hubMatchPaths(h),
  }));

  const platformItems: NavItem[] = [
    {
      href: "/consultant",
      label: t("consultant"),
      icon: Users,
      show: isConsultant,
    },
    { href: "/billing", label: t("billing"), icon: CreditCard, show: isAdmin },
    { href: "/admin", label: t("admin"), icon: Settings, show: isAdmin },
  ].filter((i) => i.show);

  const auditorItems: NavItem[] = [
    {
      href: "/auditor",
      label: t("auditorPortal"),
      icon: ClipboardCheck,
      show: isAuditor,
    },
  ];

  const fwSections = useMemo(() => {
    const all: {
      key: FwKey;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      root: string;
      items: NavItem[];
    }[] = [
      {
        key: "dpdp",
        label: t("dpdpWorkspace"),
        icon: FW_ICON.dpdp,
        root: frameworkWorkspacePath("dpdp"),
        items: dpdpItems.filter((i) => i.show),
      },
      {
        key: "sebi_cscrf",
        label: t("sebiCscrf"),
        icon: FW_ICON.sebi_cscrf,
        root: frameworkWorkspacePath("sebi_cscrf"),
        items: sebiItems.filter((i) => i.show),
      },
      {
        key: "iso_27001",
        label: t("isoWorkspace"),
        icon: FW_ICON.iso_27001,
        root: frameworkWorkspacePath("iso_27001"),
        items: isoItems.filter((i) => i.show),
      },
    ];
    return all.filter((s) => entitled.includes(s.key));
    // Items arrays are rebuilt each render from stable hub defs + role flags.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entitled, isAdmin, t, dpdpActiveKey]);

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

  const linkCls = (active: boolean, iconOnly: boolean) =>
    cn(
      "flex items-center rounded-lg text-[13px] transition",
      iconOnly ? "justify-center px-2 py-2.5" : "gap-3 px-3 py-2",
      active
        ? "bg-sidebar-active text-foreground font-semibold"
        : "text-foreground/80 hover:bg-surface-muted font-medium",
    );

  const renderItem = (item: NavItem, iconOnly: boolean, indent = false) => {
    const active = isActive(item);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setDrawer(false)}
        aria-current={active ? "page" : undefined}
        title={iconOnly ? item.label : undefined}
        className={cn(linkCls(active, iconOnly), indent && !iconOnly && "pl-9")}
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
  };

  const renderNav = (iconOnly: boolean) => {
    if (isAuditor) {
      return (
        <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-2 py-4">
          <div className="flex flex-col gap-0.5">
            {auditorItems
              .filter((i) => i.show)
              .map((i) => renderItem(i, iconOnly))}
          </div>
        </nav>
      );
    }

    return (
      <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-2 py-4">
        {/* Frameworks launcher */}
        <div className="flex flex-col gap-0.5">
          {renderItem(
            {
              href: "/frameworks",
              label: t("frameworks"),
              icon: LayoutGrid,
              show: !isPureConsultant,
              exact: true,
            },
            iconOnly,
          )}
        </div>

        {/* Active framework accordions — stay visible on Billing / Admin */}
        {showFrameworkAccordions && fwSections.length > 0 && (
          <div className="flex flex-col gap-0.5">
            {!iconOnly && (
              <p className="text-muted-foreground mb-1 px-3 text-[10px] font-semibold tracking-wider uppercase">
                {t.has("workspaces") ? t("workspaces") : "Workspaces"}
              </p>
            )}
            {fwSections.map((fw) => {
              const expanded = openFw === fw.key;
              const inThis =
                pathInFramework(pathname) === fw.key ||
                (fw.key === "dpdp" &&
                  !inSebi &&
                  !inIso &&
                  !inLauncher &&
                  !inPlatform);
              const FwIcon = fw.icon;

              if (iconOnly) {
                return (
                  <Link
                    key={fw.key}
                    href={fw.root}
                    title={fw.label}
                    onClick={() => {
                      setOpenFw(fw.key);
                      if (typeof window !== "undefined") {
                        window.localStorage.setItem(SIDEBAR_FW_KEY, fw.key);
                      }
                      setDrawer(false);
                    }}
                    className={linkCls(inThis || expanded, true)}
                  >
                    <FwIcon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        inThis || expanded
                          ? "text-primary"
                          : "text-muted-foreground",
                      )}
                    />
                  </Link>
                );
              }

              return (
                <div key={fw.key} className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => toggleFw(fw.key)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] transition",
                      inThis || expanded
                        ? "bg-sidebar-active text-foreground font-semibold"
                        : "text-foreground/80 hover:bg-surface-muted font-medium",
                    )}
                  >
                    <FwIcon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        inThis || expanded
                          ? "text-primary"
                          : "text-muted-foreground",
                      )}
                    />
                    <span className="min-w-0 flex-1 truncate">{fw.label}</span>
                    {expanded ? (
                      <ChevronDown className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <ChevronRight className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
                    )}
                  </button>
                  {expanded &&
                    fw.items.map((item) => renderItem(item, false, true))}
                </div>
              );
            })}
          </div>
        )}

        {/* Platform */}
        {platformItems.length > 0 && (
          <div className="flex flex-col gap-0.5">
            {!iconOnly && (
              <p className="text-muted-foreground mb-1 px-3 text-[10px] font-semibold tracking-wider uppercase">
                {t("platform")}
              </p>
            )}
            {platformItems.map((i) => renderItem(i, iconOnly))}
          </div>
        )}
      </nav>
    );
  };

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
      <header className="bg-band text-band-foreground border-band-border sticky top-0 z-40 flex h-[var(--topbar-height)] shrink-0 items-center gap-2 border-b px-3 sm:gap-3 sm:px-4">
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setDrawer(true)}
          className="text-band-foreground rounded-btn p-2 transition hover:bg-white/10 md:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <Link
          href={homePathForRole(user?.role)}
          className="flex shrink-0 items-center font-extrabold"
          aria-label="Dataspace GovernanceOps AI — home"
        >
          <BrandLogo onDark width={168} height={34} />
        </Link>

        <span
          className="bg-band-border mx-1 hidden h-5 w-px md:block"
          aria-hidden="true"
        />
        <span className="hidden shrink-0 items-center gap-1.5 text-sm font-semibold md:inline-flex">
          {workspaceLabel}
        </span>

        <div className="flex-1" />

        <NotificationBell onBand />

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

      <div className="flex min-h-0 flex-1">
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

        <main
          id="main"
          className="bg-surface-muted flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
        >
          <WorkspaceHubTabs />
          <div className="min-h-0 flex-1 overflow-y-auto [--section-pad:1.5rem] sm:[--section-pad:1.75rem]">
            {children}
            <footer className="border-border text-muted-foreground mt-6 flex justify-center border-t px-6 py-4 text-xs">
              <PoweredBy />
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
}
