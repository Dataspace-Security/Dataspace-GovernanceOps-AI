"use client";

import { useState, useRef } from "react";
import { cn } from "@/lib/utils";

export type TabDef = { id: string; label: string };

/**
 * Accessible tabs: roving arrow-key focus, aria-selected, focus-visible ring.
 * Controlled-by-state (client). Render children via the `active` render-prop.
 */
export function Tabs({
  tabs,
  initial,
  children,
  className,
}: {
  tabs: TabDef[];
  initial?: string;
  children: (active: string) => React.ReactNode;
  className?: string;
}) {
  const [active, setActive] = useState(initial ?? tabs[0]?.id);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKey(e: React.KeyboardEvent, i: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next =
      e.key === "ArrowRight"
        ? (i + 1) % tabs.length
        : (i - 1 + tabs.length) % tabs.length;
    setActive(tabs[next].id);
    refs.current[next]?.focus();
  }

  return (
    <div className={className}>
      <div
        role="tablist"
        className="border-border flex flex-wrap gap-1 border-b"
      >
        {tabs.map((tab, i) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(tab.id)}
              onKeyDown={(e) => onKey(e, i)}
              className={cn(
                "-mb-px rounded-t-md border-b-2 px-3.5 py-2 text-sm font-semibold transition",
                selected
                  ? "border-primary text-primary"
                  : "text-muted-foreground hover:text-foreground border-transparent",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" className="mt-4">
        {children(active)}
      </div>
    </div>
  );
}
