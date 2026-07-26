"use client";

import { useTranslations } from "next-intl";
import { usePathname, Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { activeHubTabsForPath, sectionNavKey } from "./workspace-hubs";

/**
 * Per-hub sub-navigation tab bar for the SEBI + DPDP workspaces — the same
 * pattern as <IsoHubTabs/>, sourced from workspace-hubs.ts. Renders sticky below
 * the context band for hubs that group several pages; returns null elsewhere
 * (single-page hubs, the launcher, platform routes, and the whole ISO workspace,
 * which carries its own tab bar). Wrapped in a labelled <nav> landmark.
 */
export function WorkspaceHubTabs() {
  const pathname = usePathname();
  const t = useTranslations("Nav");
  const tabs = activeHubTabsForPath(pathname);
  if (!tabs) return null;

  // Longest-prefix match wins, so a hub whose first tab href is a prefix of its
  // siblings (e.g. Governance "/governance") doesn't stay highlighted on every
  // sub-page — the most specific tab is the active one.
  const activeHref =
    tabs
      .filter(
        (tab) => pathname === tab.href || pathname.startsWith(tab.href + "/"),
      )
      .reduce<string | null>(
        (best, tab) =>
          !best || tab.href.length > best.length ? tab.href : best,
        null,
      ) ?? null;

  return (
    <nav
      aria-label={t(sectionNavKey(pathname))}
      className="border-border bg-card sticky top-[var(--topbar-height)] z-30 border-b px-4 sm:px-6"
    >
      <div className="mx-auto flex max-w-[84rem] flex-wrap gap-x-5">
        {tabs.map((tab) => {
          const active = tab.href === activeHref;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px border-b-2 py-3 text-sm transition",
                active
                  ? "border-primary text-primary font-semibold"
                  : "text-muted-foreground hover:text-foreground border-transparent",
              )}
            >
              {t(tab.labelKey)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
