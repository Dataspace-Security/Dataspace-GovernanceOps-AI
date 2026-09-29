"use client";

import { useEffect, useState } from "react";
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
} from "lucide-react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import type { Role } from "@prisma/client";
import { cn, hasRole } from "@/lib/utils";
import { BrandLogo } from "@/components/BrandLogo";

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

  // Better Auth session state — synced from server on mount and visibility change.
  const [user, setUser] = useState<ActiveUser>(null);
  const [loading, setLoading] = useState(true);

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
        { href: "/docs", label: "Docs" },
        { href: "/#dpdp", label: "DPDP Act 2023" },
        { href: "/#sebi", label: "SEBI CSCRF" },
      ];

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    router.push("/pricing");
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
          className="hidden shrink-0 items-center lg:flex"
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
              placeholder="Search frameworks, controls…"
              className="border-border bg-surface-muted focus-visible:border-primary focus-visible:bg-card focus-visible:ring-ring/30 h-9 w-full rounded-full border pr-4 pl-9 text-sm transition outline-none focus-visible:ring-2"
            />
          </div>
        </form>

        {/* Links (desktop) */}
        <ul className="ml-auto hidden items-center gap-1 md:flex">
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
            ) : (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={pathname === l.href ? "page" : undefined}
                  className={cn(
                    "rounded-btn text-foreground/80 hover:bg-surface-muted hover:text-foreground px-3 py-2 text-sm font-medium transition",
                    pathname === l.href && "text-primary",
                  )}
                >
                  {l.label}
                </Link>
              </li>
            ),
          )}
        </ul>

        {/* Auth area (desktop) */}
        <div className="hidden items-center gap-2 md:flex">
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
                className="rounded-btn bg-primary text-primary-foreground hover:bg-primary-hover px-4 py-2 text-sm font-semibold shadow-[0_0_15px_rgba(83,74,183,0.4)] transition hover:shadow-[0_0_20px_rgba(83,74,183,0.6)]"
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
          className="rounded-btn hover:bg-surface-muted ml-auto p-2 md:hidden"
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
          className="border-border bg-card border-t md:hidden"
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
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-btn hover:bg-surface-muted px-3 py-2.5 text-sm font-medium"
              >
                {l.label}
              </Link>
            ))}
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
