"use client";

import { useMemo, useState } from "react";
import { Check, Lock, ChevronDown, ArrowRight, FileCheck2 } from "lucide-react";
import { Card, Progress } from "@/components/ui";
import type { ControlCard } from "@/lib/program/queries";

type PhaseState = "done" | "active" | "locked";
type Phase = {
  tier: number;
  cards: ControlCard[];
  total: number;
  done: number;
  pct: number;
  categories: string[];
  state: PhaseState;
};

function buildPhases(cards: ControlCard[]): Phase[] {
  const byTier = new Map<number, ControlCard[]>();
  for (const c of cards) {
    const list = byTier.get(c.tier);
    if (list) list.push(c);
    else byTier.set(c.tier, [c]);
  }
  return [...byTier.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([tier, list]) => {
      const done = list.filter((c) => c.status === "implemented").length;
      const actionable = list.some(
        (c) => !c.blocked && c.status !== "implemented",
      );
      const state: PhaseState =
        done === list.length ? "done" : actionable ? "active" : "locked";
      return {
        tier,
        cards: [...list].sort((a, b) => a.code.localeCompare(b.code)),
        total: list.length,
        done,
        pct: list.length ? Math.round((done / list.length) * 100) : 0,
        categories: [...new Set(list.map((c) => c.category))],
        state,
      };
    });
}

const PHASE_LABEL = ["Foundations", "Build", "Strengthen", "Harden", "Extend"];

const STATUS_WORD: Record<ControlCard["status"], string> = {
  implemented: "Implemented",
  in_progress: "In progress",
  not_started: "Not started",
};

/**
 * Roadmap path — controls laid out as a phased journey by dependency tier
 * (tier 0 = no prerequisites). Each phase shows progress and a state; later
 * phases read as "locked" until their prerequisites are met. Expanding a phase
 * reveals its controls; a row opens the answer drawer via `onSelect`.
 */
export function ControlRoadmap({
  cards,
  onSelect,
}: {
  cards: ControlCard[];
  onSelect: (card: ControlCard) => void;
}) {
  const phases = useMemo(() => buildPhases(cards), [cards]);

  // Open the first active phase by default; persists across refreshes.
  const [expanded, setExpanded] = useState<Set<number>>(() => {
    const firstActive = phases.find((p) => p.state === "active");
    const seed = firstActive ?? phases[0];
    return new Set(seed ? [seed.tier] : []);
  });
  const toggle = (t: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });

  if (phases.length === 0) {
    return (
      <Card className="mt-6">
        <p className="text-muted-foreground text-sm">No controls to show.</p>
      </Card>
    );
  }

  return (
    <div className="mt-6 flex flex-col">
      {phases.map((p, i) => {
        const open = expanded.has(p.tier);
        const last = i === phases.length - 1;
        return (
          <div key={p.tier} className="flex gap-3">
            {/* Journey rail */}
            <div className="flex flex-col items-center">
              <span
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                  p.state === "done"
                    ? "bg-success/15 text-success"
                    : p.state === "active"
                      ? "bg-primary text-primary-foreground"
                      : "bg-surface-muted text-muted-foreground border-border border"
                }`}
              >
                {p.state === "done" ? (
                  <Check className="h-4 w-4" />
                ) : p.state === "locked" ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : (
                  i + 1
                )}
              </span>
              {!last && <span className="bg-border w-px flex-1" />}
            </div>

            {/* Phase card */}
            <div className={`min-w-0 flex-1 ${last ? "" : "pb-3"}`}>
              <Card className="p-0">
                <button
                  type="button"
                  onClick={() => toggle(p.tier)}
                  aria-expanded={open}
                  className="hover:bg-surface/60 flex w-full items-center gap-3 px-4 py-3 text-left transition"
                >
                  <ChevronDown
                    className={`text-muted-foreground h-4 w-4 shrink-0 transition-transform ${
                      open ? "" : "-rotate-90"
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">
                        Phase {i + 1}
                        {PHASE_LABEL[i] ? ` · ${PHASE_LABEL[i]}` : ""}
                      </span>
                      {p.state === "locked" && (
                        <span className="bg-warning/15 text-warning inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold">
                          <Lock className="h-3 w-3" /> Locked
                        </span>
                      )}
                      {p.state === "active" && (
                        <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-[10px] font-semibold">
                          In progress
                        </span>
                      )}
                      {p.state === "done" && (
                        <span className="bg-success/12 text-success rounded-full px-2 py-0.5 text-[10px] font-semibold">
                          Done
                        </span>
                      )}
                    </div>
                    <div className="text-text-tertiary mt-0.5 truncate text-xs">
                      {p.categories.join(" · ")}
                    </div>
                  </div>
                  <span className="text-text-tertiary shrink-0 text-xs whitespace-nowrap tabular-nums">
                    {p.done}/{p.total} done
                  </span>
                  <div className="hidden w-24 shrink-0 sm:block">
                    <Progress
                      value={p.pct}
                      tone={p.pct >= 80 ? "ok" : "primary"}
                    />
                  </div>
                </button>

                {open && (
                  <ul className="border-border border-t">
                    {p.cards.map((c) => (
                      <li key={c.controlId}>
                        <button
                          type="button"
                          onClick={() => onSelect(c)}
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
                          <span className="sr-only">
                            {STATUS_WORD[c.status]}
                          </span>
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
                          {c.hasEvidence && (
                            <FileCheck2
                              className="text-success hidden h-3.5 w-3.5 shrink-0 sm:block"
                              aria-label="Has evidence"
                            />
                          )}
                          <span className="text-text-tertiary hidden shrink-0 text-xs tabular-nums sm:block">
                            {c.questionsAnswered}/{c.questionsTotal}
                          </span>
                          <ArrowRight className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        );
      })}
    </div>
  );
}
