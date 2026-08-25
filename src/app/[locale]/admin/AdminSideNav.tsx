"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export type AdminNavItem = {
  href: string;
  label: string;
  superOnly?: boolean;
};

/**
 * Admin secondary rail. Fixed — does not scroll.
 * Only the right-hand content pane scrolls.
 */
export function AdminSideNav({
  items,
  title,
}: {
  items: AdminNavItem[];
  title: string;
}) {
  const pathname = usePathname();

  function isActive(href: string) {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <aside
      className={cn(
        "bg-sidebar border-sidebar-border flex w-full shrink-0 flex-col border-b",
        "md:h-full md:w-56 md:overflow-hidden md:border-r md:border-b-0",
      )}
    >
      <p className="text-muted-foreground shrink-0 px-4 pt-4 pb-2 text-[10px] font-semibold tracking-wider uppercase">
        {title}
      </p>
      <nav className="flex flex-row flex-wrap gap-0.5 px-2 pb-3 md:flex-1 md:flex-col md:flex-nowrap md:overflow-hidden">
        {items.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-1.5 text-[13px] whitespace-nowrap transition md:py-2",
                active
                  ? "bg-sidebar-active text-foreground font-semibold"
                  : "text-foreground/80 hover:bg-surface-muted font-medium",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
