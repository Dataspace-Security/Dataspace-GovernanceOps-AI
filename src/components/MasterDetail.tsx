"use client";

import { useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Search } from "lucide-react";

/**
 * Reusable master–detail shell: a searchable (optionally grouped) list on the
 * left and a live detail panel on the right. The detail is re-mounted whenever
 * the selection changes (keyed by id), so a stateful detail editor resets to the
 * selected row's values. Generic over the item type T.
 */
export function MasterDetail<T>({
  items,
  getId,
  group,
  search,
  renderRow,
  renderDetail,
  searchPlaceholder = "Search",
  emptyDetail,
  height = "h-[72vh] min-h-[540px]",
}: {
  items: T[];
  getId: (t: T) => string;
  /** Optional grouping — returns a stable key + display label per item. */
  group?: (t: T) => { key: string; label: string };
  /** Optional client-side filter; q is already lower-cased + trimmed. */
  search?: (t: T, q: string) => boolean;
  renderRow: (t: T, active: boolean) => ReactNode;
  renderDetail: (t: T) => ReactNode;
  searchPlaceholder?: string;
  emptyDetail?: ReactNode;
  height?: string;
}) {
  const [q, setQ] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(
    items[0] ? getId(items[0]) : null,
  );

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!search || !needle) return items;
    return items.filter((it) => search(it, needle));
  }, [items, q, search]);

  const groups = useMemo(() => {
    if (!group) return [{ key: "", label: "", items: filtered }];
    const m = new Map<string, { label: string; items: T[] }>();
    for (const it of filtered) {
      const g = group(it);
      const e = m.get(g.key) ?? { label: g.label, items: [] };
      e.items.push(it);
      m.set(g.key, e);
    }
    return [...m.entries()].map(([key, v]) => ({
      key,
      label: v.label,
      items: v.items,
    }));
  }, [filtered, group]);

  const selected =
    items.find((it) => getId(it) === selectedId) ?? filtered[0] ?? null;
  const selectedKey = selected ? getId(selected) : null;

  return (
    <div
      className={cn(
        "rounded-card border-border bg-card shadow-card flex overflow-hidden border",
        height,
      )}
    >
      {/* Master list */}
      <div className="border-border flex w-[300px] shrink-0 flex-col border-r">
        {search && (
          <div className="border-border border-b p-3">
            <div className="border-border bg-surface-muted focus-within:border-primary rounded-btn flex items-center gap-2 border px-2.5 py-1.5">
              <Search className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={searchPlaceholder}
                className="placeholder:text-muted-foreground w-full bg-transparent text-sm outline-none"
              />
            </div>
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-2">
          {groups.map((g) => (
            <div key={g.key} className="mb-2">
              {g.label && (
                <p className="text-text-tertiary px-2 py-1 text-[10px] font-semibold tracking-wider uppercase">
                  {g.label}
                </p>
              )}
              {g.items.map((it) => {
                const id = getId(it);
                const active = id === selectedKey;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedId(id)}
                    className={cn(
                      "rounded-btn block w-full px-2 py-2 text-left transition",
                      active ? "bg-accent" : "hover:bg-surface-muted",
                    )}
                  >
                    {renderRow(it, active)}
                  </button>
                );
              })}
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="text-muted-foreground px-2 py-6 text-center text-sm">
              No matches.
            </p>
          )}
        </div>
      </div>

      {/* Detail panel */}
      <div className="min-w-0 flex-1 overflow-y-auto">
        {selected ? (
          <div key={selectedKey ?? undefined}>{renderDetail(selected)}</div>
        ) : (
          (emptyDetail ?? (
            <div className="text-muted-foreground grid h-full place-items-center text-sm">
              Select an item to view its detail.
            </div>
          ))
        )}
      </div>
    </div>
  );
}
