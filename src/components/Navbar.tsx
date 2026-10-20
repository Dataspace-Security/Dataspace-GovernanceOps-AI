"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";
import {
  Search,
  Menu,
  X,
  ChevronDown,
  LayoutDashboard,
  User,
  LogOut,
  ArrowRight,
  Library,
} from "lucide-react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import type { Role } from "@prisma/client";
import { cn, hasRole } from "@/lib/utils";
import { BrandLogo } from "@/components/BrandLogo";

/** Framework pages in the public "Frameworks" menu (desktop and mobile). */
const FRAMEWORK_MENU = [
  {
    href: "/frameworks/dpdp",
    code: "DPDP",
    name: "DPDP Act 2023",
    desc: "India's data protection law",
    tone: "var(--primary)",
  },
  {
    href: "/frameworks/sebi-cscrf",
    code: "SEBI",
    name: "SEBI CSCRF",
    desc: "Cyber resilience for regulated entities",
    tone: "#d97706",
  },
  {
    href: "/frameworks/iso-27001",
    code: "ISO",
    name: "ISO/IEC 27001:2022",
    desc: "Information security management",
    tone: "#0f7a55",
  },
] as const;

type ActiveUser = {
  id: string;
  name?: string | null;
  email: string;
  role: Role;
  orgId: string | null;
  locale: string;
} | null;

export function Navbar() {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [q, setQ] = useState("");
  const [fwOpen, setFwOpen] = useState(false); // desktop Frameworks menu
  const [fwMobile, setFwMobile] = useState(true); // mobile Frameworks group
  const fwRef = useRef<HTMLLIElement>(null);
  const fwTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Better Auth session state — synced from server on mount and visibility change.
  const [user, setUser] = useState<ActiveUser>(null);
  const [loading, setLoading] = useState(true);

  // Shadow under the bar once the page has scrolled.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Mobile menu: close on Escape and whenever the route changes.
  useEffect(() => {
    if (!open && !fwOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setFwOpen(false);
      }
    };
    const onDown = (e: PointerEvent) => {
      if (fwRef.current && !fwRef.current.contains(e.target as Node))
        setFwOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open, fwOpen]);
  // (React's "adjust state when a prop changes" pattern — no effect needed.)
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
    setMenu(false);
    setFwOpen(false);
  }

  /** Active for the page itself and anything beneath it (/frameworks/dpdp). */
  const isActive = (href: string) =>
    !href.includes("#") &&
    (pathname === href || (href !== "/" && pathname.startsWith(`${href}/`)));

  // Hover intent for the desktop menu (small close delay so the pointer can
  // travel from the trigger into the panel).
  const fwEnter = () => {
    if (fwTimer.current) clearTimeout(fwTimer.current);
    setFwOpen(true);
  };
  const fwLeave = () => {
    fwTimer.current = setTimeout(() => setFwOpen(false), 140);
  };

  useEffect(() => {
    let cancelled = false;
    const sync = async () => {
      try {
        const { data } = await authClient.getSession();
        const u = (data as { user?: ActiveUser } | null)?.user ?? null;
        if (!cancelled) {
          setUser(u);
          setLoading(false);
        }
      } catch {
        if (!cancelled) setLoading(false);
      }
    };
    sync();
    const onVis = () => {
      if (document.visibilityState === "visible") sync();
    };
    window.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      window.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  // Use server-fresh user for navigation decisions
  const activeUser = user;
  const isAuthed = activeUser !== null;

  // User state is managed by getSession / visibilitychange in the effect above.
  // When authClient.getSession() returns null, `user` clears naturally and
  // the navbar re-renders with the logged-out links — no full-page reload needed.
  const isAdmin = user ? hasRole(user.role, "ADMIN") : false;
  const isConsultant =
    user?.role === "CONSULTANT" || user?.role === "SUPER_ADMIN";

  const links: { href: string; label: string; free?: boolean }[] = user
    ? [
        { href: "/dashboard", label: t("dashboard") },
        { href: "/compliance", label: t("compliance") },
        { href: "/governance", label: t("governance") },
        { href: "/reports", label: t("reports") },
        ...(isConsultant ? [{ href: "/consultant", label: t("clients") }] : []),
        ...(isAdmin
          ? [
              // { href: "/approvals", label: t("approvals") },
              { href: "/billing", label: t("billing") },
              { href: "/admin", label: t("admin") },
            ]
          : []),
      ]
    : [
        // Public site: real, crawlable pages only.
        { href: "/frameworks", label: t("frameworks") },
        { href: "/#solutions", label: t("solutions") },
        { href: "/pricing", label: t("pricing") },
        { href: "/security", label: t("security") },
        { href: "/docs", label: t("docs") },
        { href: "/about", label: t("about") },
        { href: "/contact", label: t("contact") },
      ];

  // Search opens the documentation portal filtered to the query.
  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim();
    setOpen(false);
    router.push(term ? `/docs?q=${encodeURIComponent(term)}` : "/docs");
  }

  const initials = (activeUser?.name ?? activeUser?.email ?? "U")
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");

  return (
    <header
      className={cn(
        "border-border bg-card/95 sticky top-0 z-40 border-b backdrop-blur transition-shadow",
        scrolled && "shadow-card",
      )}
    >
      <nav
        aria-label="Main navigation"
        className="layout-container flex h-16 items-center gap-4"
      >
        {/* Brand */}
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 font-extrabold"
          aria-label={t("brand")}
        >
          <BrandLogo alt={t("brand")} />
        </Link>

        {/* Search (desktop) */}
        <form
          onSubmit={submitSearch}
          className="hidden shrink-0 items-center xl:flex"
        >
          <div className="relative w-full max-w-sm">
            <Search
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search"
              placeholder="Search guides & controls…"
              className="border-border bg-surface-muted focus-visible:border-primary focus-visible:bg-card focus-visible:ring-ring/30 h-9 w-full rounded-full border pr-4 pl-9 text-sm transition outline-none focus-visible:ring-2"
            />
          </div>
        </form>

        {/* Links (desktop) */}
        <ul className="ml-auto hidden items-center gap-0.5 lg:flex">
          {links.map((l) =>
            l.free ? (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="bg-success/12 text-success hover:bg-success/20 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition"
                >
                  <span className="bg-success h-1.5 w-1.5 rounded-full" />
                  {l.label}
                </Link>
              </li>
            ) : !user && l.href === "/frameworks" ? (
              <li
                key={l.href}
                ref={fwRef}
                className="relative"
                onMouseEnter={fwEnter}
                onMouseLeave={fwLeave}
              >
                <button
                  type="button"
                  aria-expanded={fwOpen}
                  aria-controls="nav-frameworks"
                  onClick={() => setFwOpen((v) => !v)}
                  className={cn(
                    "rounded-btn text-foreground/80 hover:bg-surface-muted hover:text-foreground inline-flex items-center gap-1 px-3 py-2 text-sm font-medium whitespace-nowrap transition",
                    (isActive("/frameworks") || fwOpen) &&
                      "text-primary bg-primary/8",
                  )}
                >
                  {l.label}
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 transition-transform",
                      fwOpen && "rotate-180",
                    )}
                    aria-hidden="true"
                  />
                </button>
                {fwOpen && (
                  <div
                    id="nav-frameworks"
                    className="absolute top-full left-1/2 z-30 w-[22rem] -translate-x-1/2 pt-2"
                  >
                    <div className="rounded-card border-border bg-card shadow-lift overflow-hidden border p-2">
                      <ul>
                        {FRAMEWORK_MENU.map((f) => (
                          <li key={f.href}>
                            <Link
                              href={f.href}
                              aria-current={
                                pathname === f.href ? "page" : undefined
                              }
                              className={cn(
                                "hover:bg-surface-muted flex items-center gap-3 rounded-lg px-3 py-2.5 transition",
                                pathname === f.href && "bg-primary/8",
                              )}
                            >
                              <span
                                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[10px] font-extrabold tracking-wide text-white"
                                style={{ background: f.tone }}
                                aria-hidden="true"
                              >
                                {f.code}
                              </span>
                              <span className="min-w-0">
                                <span className="text-foreground block text-sm font-semibold">
                                  {f.name}
                                </span>
                                <span className="text-muted-foreground block text-xs">
                                  {f.desc}
                                </span>
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                      <div className="border-border mt-1 flex items-center justify-between gap-2 border-t px-3 pt-2.5 pb-1.5">
                        <Link
                          href="/frameworks"
                          className="text-primary inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
                        >
                          <Library className="h-4 w-4" aria-hidden="true" />
                          All frameworks
                        </Link>
                        <Link
                          href="/frameworks#request"
                          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs font-medium"
                        >
                          Request a framework
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
              </li>
            ) : (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={isActive(l.href) ? "page" : undefined}
                  className={cn(
                    "rounded-btn text-foreground/80 hover:bg-surface-muted hover:text-foreground px-3 py-2 text-sm font-medium whitespace-nowrap transition",
                    isActive(l.href) && "text-primary bg-primary/8",
                  )}
                >
                  {l.label}
                </Link>
              </li>
            ),
          )}
        </ul>

        {/* Auth area (desktop) */}
        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          {isAuthed && activeUser ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenu((v) => !v)}
                aria-expanded={menu}
                className="border-border hover:bg-surface-muted flex items-center gap-2 rounded-full border py-1 pr-2 pl-1 transition"
              >
                <span className="bg-primary text-primary-foreground grid h-8 w-8 place-items-center rounded-full text-xs font-bold">
                  {initials}
                </span>
                <ChevronDown
                  className="text-muted-foreground h-4 w-4"
                  aria-hidden="true"
                />
              </button>
              {menu && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setMenu(false)}
                  />
                  <div className="rounded-card border-border bg-card shadow-lift absolute right-0 z-20 mt-2 w-56 overflow-hidden border">
                    <div className="border-border border-b px-4 py-3">
                      <p className="truncate text-sm font-semibold">
                        {activeUser.name ?? activeUser.email}
                      </p>
                      <p className="text-muted-foreground truncate text-xs">
                        {activeUser.email}
                      </p>
                    </div>
                    <MenuItem
                      href="/dashboard"
                      icon={<LayoutDashboard className="h-4 w-4" />}
                      onClick={() => setMenu(false)}
                    >
                      {t("dashboard")}
                    </MenuItem>
                    <MenuItem
                      href="/account"
                      icon={<User className="h-4 w-4" />}
                      onClick={() => setMenu(false)}
                    >
                      {t("account")}
                    </MenuItem>
                    <button
                      type="button"
                      onClick={async () => {
                        setMenu(false);
                        // Use Better Auth signOut + hard redirect.
                        await authClient.signOut();
                        window.location.replace("/");
                      }}
                      className="border-border text-foreground hover:bg-surface-muted flex w-full items-center gap-2.5 border-t px-4 py-2.5 text-left text-sm transition"
                    >
                      <LogOut className="text-muted-foreground h-4 w-4" />
                      {t("logout")}
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-btn text-foreground hover:bg-surface-muted px-4 py-2 text-sm font-semibold transition"
              >
                {t("login")}
              </Link>
              <Link
                href="/signup"
                className="rounded-btn bg-primary text-primary-foreground hover:bg-primary-hover px-4 py-2 text-sm font-semibold whitespace-nowrap shadow-[0_0_15px_rgba(83,74,183,0.4)] transition hover:shadow-[0_0_20px_rgba(83,74,183,0.6)]"
              >
                {t("signup")}
              </Link>
            </>
          )}
        </div>

        {/* Mobile toggle */}
        <button
          type="button"
          aria-label="Toggle menu"
          aria-expanded={open}
          aria-controls="mobile-menu"
          className="rounded-btn hover:bg-surface-muted ml-auto p-2 lg:hidden"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </nav>

      {/* Mobile menu */}
      {open && (
        <div
          id="mobile-menu"
          className="border-border bg-card max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t lg:hidden"
        >
          <div className="layout-container flex flex-col py-3">
            <form onSubmit={submitSearch} className="mb-2">
              <div className="relative">
                <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  aria-label="Search"
                  placeholder="Search…"
                  className="border-border bg-surface-muted focus-visible:border-primary focus-visible:bg-card h-11 w-full rounded-full border pr-4 pl-9 text-sm outline-none"
                />
              </div>
            </form>
            {links.map((l) =>
              !user && l.href === "/frameworks" ? (
                <div key={l.href}>
                  <button
                    type="button"
                    aria-expanded={fwMobile}
                    aria-controls="mobile-frameworks"
                    onClick={() => setFwMobile((v) => !v)}
                    className={cn(
                      "rounded-btn hover:bg-surface-muted flex w-full items-center justify-between px-3 py-2.5 text-left text-sm font-medium",
                      isActive("/frameworks") && "text-primary",
                    )}
                  >
                    {l.label}
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 transition-transform",
                        fwMobile && "rotate-180",
                      )}
                      aria-hidden="true"
                    />
                  </button>
                  {fwMobile && (
                    <ul
                      id="mobile-frameworks"
                      className="border-border mb-1 ml-3 border-l pl-2"
                    >
                      {[
                        { href: "/frameworks", name: "All frameworks" },
                        ...FRAMEWORK_MENU,
                        {
                          href: "/frameworks#request",
                          name: "Request a framework",
                        },
                      ].map((f) => (
                        <li key={f.href}>
                          <Link
                            href={f.href}
                            onClick={() => setOpen(false)}
                            aria-current={
                              pathname === f.href ? "page" : undefined
                            }
                            className={cn(
                              "rounded-btn hover:bg-surface-muted text-foreground/80 flex items-center gap-2 px-3 py-2 text-sm",
                              pathname === f.href &&
                                "text-primary font-semibold",
                            )}
                          >
                            {"tone" in f && (
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ background: f.tone }}
                                aria-hidden="true"
                              />
                            )}
                            {f.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(l.href) ? "page" : undefined}
                  className={cn(
                    "rounded-btn hover:bg-surface-muted px-3 py-2.5 text-sm font-medium",
                    isActive(l.href) && "text-primary",
                  )}
                >
                  {l.label}
                </Link>
              ),
            )}
            <div className="border-border mt-2 flex gap-2 border-t pt-3">
              {isAuthed && activeUser ? (
                <>
                  <Link
                    href="/account"
                    onClick={() => setOpen(false)}
                    className="rounded-btn border-border flex-1 border px-3 py-2.5 text-center text-sm font-semibold"
                  >
                    {t("account")}
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      setOpen(false);
                      await authClient.signOut();
                      window.location.replace("/");
                    }}
                    className="rounded-btn bg-primary text-primary-foreground flex-1 px-3 py-2.5 text-sm font-semibold"
                  >
                    {t("logout")}
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="rounded-btn border-border flex-1 border px-3 py-2.5 text-center text-sm font-semibold"
                  >
                    {t("login")}
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setOpen(false)}
                    className="rounded-btn bg-primary text-primary-foreground flex-1 px-3 py-2.5 text-center text-sm font-semibold"
                  >
                    {t("signup")}
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

function MenuItem({
  href,
  icon,
  onClick,
  children,
}: {
  href: string;
  icon: React.ReactNode;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="text-foreground hover:bg-surface-muted flex items-center gap-2.5 px-4 py-2.5 text-sm transition"
    >
      <span className="text-muted-foreground">{icon}</span>
      {children}
    </Link>
  );
}
