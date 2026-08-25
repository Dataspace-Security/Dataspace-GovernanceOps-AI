"use client";

import { useTranslations } from "next-intl";
import { usePathname, Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { activeHubTabs } from "./iso-hubs";

/**
 * Per-hub sub-navigation tab bar for the ISO workspace. Sits flush under the
 * context band (outside the scrolling page pane); returns null on single-page
 * hubs (Overview, Controls — the SoA page carries its own tabs).
 * Wrapped in a labelled <nav> landmark; labels resolve from the Nav messages.
 */
export function IsoHubTabs() {
  const pathname = usePathname();
  const t = useTranslations("Nav");
  const tabs = activeHubTabs(pathname);
  if (!tabs) return null;

  return (
    <nav
      aria-label={t("isoSectionNav")}
      className="border-border bg-card shrink-0 border-b px-4 sm:px-6"
    >
      <div className="mx-auto flex max-w-[84rem] flex-wrap gap-x-5">
        {tabs.map((tab) => {
          const active =
            pathname === tab.href || pathname.startsWith(tab.href + "/");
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
