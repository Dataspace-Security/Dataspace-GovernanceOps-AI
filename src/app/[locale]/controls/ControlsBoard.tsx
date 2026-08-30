"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  FileCheck2,
  FileX2,
  FileDown,
  ArrowRight,
  User,
  ChevronDown,
  Search,
  Lock,
} from "lucide-react";
import { Card, StatusChip, Progress } from "@/components/ui";
import { CoverageMatrix } from "./CoverageMatrix";
import { ControlDrawer } from "./ControlDrawer";
import { ControlRoadmap } from "./ControlRoadmap";
import type { ControlCard, ControlCardStatus } from "@/lib/program/queries";

const STATUS_LABEL: Record<ControlCardStatus, string> = {
  implemented: "Implemented",
  in_progress: "In progress",
  not_started: "Not started",
};
const STATUS_TONE: Record<ControlCardStatus, "ok" | "risk" | "bad"> = {
  implemented: "ok",
  in_progress: "risk",
  not_started: "bad",
};

type StatusFilter = "all" | ControlCardStatus | "blocked";
type EvidenceFilter = "all" | "has" | "missing";

export type ControlsBoardView = "roadmap" | "grouped" | "matrix";

export function ControlsBoard({
  cards,
  assessmentId,
  canEdit = false,
  framework = "dpdp",
  embedded = false,
  activeView,
  hideViewToggle = false,
}: {
  cards: ControlCard[];
  assessmentId: string | null;
  canEdit?: boolean;
  /** Active framework scope — threads into the CSV export link (mirrors the page). */
  framework?: string;
  /** When true, drop the top margin (used inside assessment detail). */
  embedded?: boolean;
  /** Controlled view — when set, parent owns which panel is shown. */
  activeView?: ControlsBoardView;
  /** Hide the Roadmap / All / Matrix pill toggle (parent tabs drive the view). */
  hideViewToggle?: boolean;
}) {
  const tf = useTranslations("Frameworks");
  const [internalView, setView] = useState<ControlsBoardView>("roadmap");
  const view = activeView ?? internalView;
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [evidence, setEvidence] = useState<EvidenceFilter>("all");
  const [owner, setOwner] = useState<string>("all");
  // The control whose detail drawer is open (null = closed).
  const [selected, setSelected] = useState<ControlCard | null>(null);
  // Categories the user has collapsed in the grouped view (all open by default).
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const toggleCategory = (c: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });

  const allFrameworks = useMemo(
    () => [...new Set(cards.flatMap((c) => c.frameworks))].sort(),
    [cards],
  );

  const owners = useMemo(
    () =>
      [
        ...new Set(cards.map((c) => c.owner).filter(Boolean)),
      ].sort() as string[],
    [cards],
  );

  const codeToTitle = useMemo(
    () => Object.fromEntries(cards.map((c) => [c.code, c.title])),
    [cards],
  );

  const q = query.trim().toLowerCase();
  // `base` applies all filters (status/evidence/owner/search); the grouped
  // register and the coverage matrix both read from it. The status filter
  // folds in a "blocked" option (a derived flag, not a stored status).
  const base = cards.filter((c) => {
    if (status === "blocked") {
      if (!c.blocked) return false;
    } else if (status !== "all" && c.status !== status) {
      return false;
    }
    if (evidence === "has" && !c.hasEvidence) return false;
    if (evidence === "missing" && c.hasEvidence) return false;
    if (owner !== "all" && c.owner !== owner) return false;
    if (
      q &&
      !c.code.toLowerCase().includes(q) &&
      !c.title.toLowerCase().includes(q) &&
      !c.category.toLowerCase().includes(q)
    )
      return false;
    return true;
  });

  // Group the filtered controls (`base`) by category for the "All controls"
  // view — each section carries its own implemented-coverage rollup.
  const groups = useMemo(() => {
    const map = new Map<string, ControlCard[]>();
    for (const c of base) {
      const k = c.category?.trim() || "Uncategorised";
      const list = map.get(k);
      if (list) list.push(c);
      else map.set(k, [c]);
    }
    return [...map.entries()]
      .map(([category, items]) => {
        const implemented = items.filter(
          (c) => c.status === "implemented",
        ).length;
        return {
          category,
          items,
          implemented,
          total: items.length,
          pct: items.length
            ? Math.round((implemented / items.length) * 100)
            : 0,
        };
      })
      .sort((a, b) => a.category.localeCompare(b.category));
    // base is a fresh array each render; depend on its inputs instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, status, evidence, owner, q]);

  const groupTone = (pct: number): "ok" | "risk" | "bad" =>
    pct >= 80 ? "ok" : pct >= 40 ? "risk" : "bad";

  const fwLabel = (key: string) => {
    try {
      return tf(key);
    } catch {
      return key.toUpperCase();
    }
  };

  return (
    <div
      className={embedded ? "flex flex-col gap-4" : "mt-8 flex flex-col gap-4"}
    >
      {/* View toggle + export — toggle hidden when parent owns the tab chrome;
          Export CSV only on All controls (grouped). */}
      <div
        className="flex flex-wrap items-center gap-3"
        hidden={hideViewToggle && view !== "grouped"}
      >
        {!hideViewToggle && (
          <div className="border-border bg-card inline-flex w-fit rounded-full border p-1 text-sm font-semibold">
            {(["roadmap", "grouped", "matrix"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={
                  view === v
                    ? "bg-primary text-primary-foreground rounded-full px-3 py-1"
                    : "text-muted-foreground rounded-full px-3 py-1"
                }
              >
                {v === "roadmap"
                  ? "Roadmap"
                  : v === "grouped"
                    ? "All controls"
                    : "Coverage matrix"}
              </button>
            ))}
          </div>
        )}
        {/* Export the full control library (server-scoped to this framework —
            not the client-side filters), matching the register CSV exports. */}
        {view === "grouped" && (
          <a
            href={`/api/controls-export?framework=${encodeURIComponent(framework)}`}
            className="border-border hover:bg-surface-muted ml-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold"
          >
            <FileDown className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </a>
        )}
      </div>

      {/* Roadmap path — controls as a phased journey by dependency tier */}
      {view === "roadmap" && (
        <ControlRoadmap cards={cards} onSelect={setSelected} />
      )}

      {/* Filters (All-controls view only) */}
      <div
        className="flex flex-wrap items-center gap-2"
        hidden={view !== "grouped"}
      >
        <div className="relative">
          <Search
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search controls…"
            aria-label="Search controls"
            className="border-border bg-card rounded-btn h-9 border pr-3 pl-8 text-sm font-medium"
          />
        </div>
        <Select
          value={status}
          onChange={(v) => setStatus(v as StatusFilter)}
          options={[
            ["all", "All statuses"],
            ["implemented", "Implemented"],
            ["in_progress", "In progress"],
            ["not_started", "Not started"],
            ["blocked", "Blocked"],
          ]}
        />
        <Select
          value={evidence}
          onChange={(v) => setEvidence(v as EvidenceFilter)}
          options={[
            ["all", "Any evidence"],
            ["has", "Has evidence"],
            ["missing", "Missing evidence"],
          ]}
        />
        {owners.length > 0 && (
          <Select
            value={owner}
            onChange={setOwner}
            options={[
              ["all", "All owners"],
              ...owners.map((o) => [o, o] as [string, string]),
            ]}
          />
        )}
        <span className="text-muted-foreground ml-auto text-sm">
          {base.length} of {cards.length}
        </span>
      </div>

      {/* Coverage matrix — status heat-grid, shared with /sebi/matrix. Reads
          the same filtered `base` set as the register. */}
      {view === "matrix" && (
        <CoverageMatrix
          cards={base}
          frameworks={allFrameworks}
          fwLabel={fwLabel}
        />
      )}

      {/* Grouped by category — collapsible domain sections with coverage rollup */}
      {view === "grouped" && (
        <div className="flex flex-col gap-3">
          {groups.length === 0 ? (
            <Card>
              <p className="text-muted-foreground text-sm">
                No controls match these filters.
              </p>
            </Card>
          ) : (
            groups.map((g) => {
              const open = !collapsed.has(g.category);
              return (
                <Card key={g.category} className="p-0">
                  <button
                    type="button"
                    onClick={() => toggleCategory(g.category)}
                    aria-expanded={open}
                    className="hover:bg-surface/60 flex w-full items-center gap-3 px-4 py-3 text-left transition"
                  >
                    <ChevronDown
                      className={`text-muted-foreground h-4 w-4 shrink-0 transition-transform ${
                        open ? "" : "-rotate-90"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                      {g.category}
                    </span>
                    <span className="text-text-tertiary shrink-0 text-xs whitespace-nowrap tabular-nums">
                      {g.implemented}/{g.total} implemented
                    </span>
                    <div className="hidden w-28 shrink-0 sm:block">
                      <Progress value={g.pct} tone={groupTone(g.pct)} />
                    </div>
                  </button>

                  {open && (
                    <ul className="border-border border-t">
                      {g.items.map((c) => (
                        <li key={c.controlId}>
                          <button
                            type="button"
                            onClick={() => setSelected(c)}
                            className="border-border/60 hover:bg-surface/60 flex w-full items-center gap-3 border-t px-4 py-2.5 text-left text-sm transition first:border-t-0"
                          >
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                c.status === "implemented"
                                  ? "bg-success"
                                  : c.status === "in_progress"
                                    ? "bg-warning"
                                    : "bg-danger"
                              }`}
                              aria-hidden="true"
                            />
                            <span className="text-text-tertiary w-20 shrink-0 text-[11px] font-semibold tracking-wide whitespace-nowrap uppercase">
                              {c.code}
                            </span>
                            <span className="min-w-0 flex-1 truncate font-medium">
                              {c.title}
                            </span>
                            {c.blocked && (
                              <span
                                className="bg-warning/15 text-warning inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                title="Blocked by a prerequisite control"
                              >
                                <Lock className="h-3 w-3" /> Blocked
                              </span>
                            )}
                            {c.hasEvidence ? (
                              <FileCheck2
                                className="text-success hidden h-3.5 w-3.5 shrink-0 sm:block"
                                aria-label="Has evidence"
                              />
                            ) : (
                              <FileX2
                                className="text-muted-foreground/50 hidden h-3.5 w-3.5 shrink-0 sm:block"
                                aria-label="No evidence"
                              />
                            )}
                            <span className="text-text-tertiary hidden shrink-0 text-xs tabular-nums sm:block">
                              {c.questionsAnswered}/{c.questionsTotal}
                            </span>
                            <span className="text-muted-foreground hidden w-24 shrink-0 items-center gap-1.5 truncate text-xs md:inline-flex">
                              <User className="h-3.5 w-3.5 shrink-0" />
                              {c.owner ?? "Unassigned"}
                            </span>
                            <StatusChip tone={STATUS_TONE[c.status]}>
                              {STATUS_LABEL[c.status]}
                            </StatusChip>
                            <ArrowRight className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* Control detail drawer — opens over the register, state preserved.
          Re-resolve the selected card from the latest `cards` so the drawer
          chrome (status chip / ownership) refreshes after a save. */}
      <ControlDrawer
        card={
          selected
            ? (cards.find((c) => c.controlId === selected.controlId) ??
              selected)
            : null
        }
        assessmentId={assessmentId}
        canEdit={canEdit}
        codeToTitle={codeToTitle}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}

function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="border-border bg-card rounded-btn h-9 border px-3 text-sm font-medium"
    >
      {options.map(([v, label]) => (
        <option key={v} value={v}>
          {label}
        </option>
      ))}
    </select>
  );
}
