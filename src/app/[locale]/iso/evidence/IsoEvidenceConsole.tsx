"use client";

import { useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import { Input, StatusChip, Badge, Card, TableCard } from "@/components/ui";
import {
  FRESHNESS_TONE,
  FRESHNESS_LABEL,
  type Freshness,
} from "@/lib/iso/control-file";
import type { EvidenceHub } from "@/lib/iso/evidence-hub";
import {
  Paperclip,
  ChevronDown,
  ChevronRight,
  FileWarning,
} from "lucide-react";

const FRESHNESS_OPTIONS: Freshness[] = [
  "expired",
  "expiring",
  "current",
  "none",
];

const selectClass =
  "border-border bg-card rounded-btn border px-2 py-1.5 text-sm";

export function IsoEvidenceConsole({ hub }: { hub: EvidenceHub }) {
  const [q, setQ] = useState("");
  const [source, setSource] = useState("");
  const [theme, setTheme] = useState("");
  const [freshness, setFreshness] = useState("");
  const [staleOnly, setStaleOnly] = useState(false);
  const [showMissing, setShowMissing] = useState(false);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return hub.rows.filter((r) => {
      if (source && r.source !== source) return false;
      if (theme && r.theme !== theme) return false;
      if (freshness && r.freshness !== freshness) return false;
      if (staleOnly && r.freshness !== "expired" && r.freshness !== "expiring")
        return false;
      if (needle) {
        const hay =
          `${r.controlCode} ${r.controlTitle} ${r.label} ${r.owner} ${r.note ?? ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [hub.rows, q, source, theme, freshness, staleOnly]);

  return (
    <div>
      {/* Filter bar */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search control, evidence, owner…"
          className="h-9 w-64 text-sm"
          aria-label="Search evidence"
        />
        <select
          value={source}
          onChange={(e) => setSource(e.target.value)}
          className={selectClass}
          aria-label="Filter by source"
        >
          <option value="">All sources</option>
          {hub.sources.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label} ({s.count})
            </option>
          ))}
        </select>
        <select
          value={theme}
          onChange={(e) => setTheme(e.target.value)}
          className={selectClass}
          aria-label="Filter by theme"
        >
          <option value="">All themes</option>
          {hub.themes.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label} ({t.count})
            </option>
          ))}
        </select>
        <select
          value={freshness}
          onChange={(e) => setFreshness(e.target.value)}
          className={selectClass}
          aria-label="Filter by freshness"
        >
          <option value="">Any freshness</option>
          {FRESHNESS_OPTIONS.map((f) => (
            <option key={f} value={f}>
              {FRESHNESS_LABEL[f]}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1.5 text-sm">
          <input
            type="checkbox"
            checked={staleOnly}
            onChange={(e) => setStaleOnly(e.target.checked)}
          />
          Stale only
        </label>
        <span className="text-muted-foreground ml-auto text-sm tabular-nums">
          {rows.length} of {hub.rows.length}
        </span>
      </div>

      {/* Table */}
      {hub.rows.length === 0 ? (
        <Card className="text-muted-foreground text-sm">
          No evidence yet. Open a control&apos;s file from the{" "}
          <Link href="/iso/soa" className="text-primary font-medium">
            Statement of Applicability
          </Link>{" "}
          to add references.
        </Card>
      ) : rows.length === 0 ? (
        <Card className="text-muted-foreground text-sm">
          No evidence matches these filters.
        </Card>
      ) : (
        <TableCard>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Control</th>
                  <th className="px-4 py-3 font-semibold">Evidence</th>
                  <th className="px-4 py-3 font-semibold">Source</th>
                  <th className="px-4 py-3 font-semibold">Owner</th>
                  <th className="px-4 py-3 font-semibold">Freshness</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    className="border-border hover:bg-surface-muted/60 border-t transition"
                  >
                    <td className="px-4 py-3 align-top">
                      <Link
                        href={`/iso/soa/${r.controlCode}`}
                        className="text-primary font-mono text-xs font-semibold hover:underline"
                      >
                        {r.controlCode}
                      </Link>
                      <div className="text-muted-foreground max-w-[16rem] text-xs">
                        {r.controlTitle}
                      </div>
                      {!r.applicable && (
                        <Badge variant="neutral" className="mt-1">
                          Excluded
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      {r.url ? (
                        <a
                          href={r.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary font-medium hover:underline"
                        >
                          {r.label}
                        </a>
                      ) : (
                        <span className="font-medium">{r.label}</span>
                      )}
                      {r.note && (
                        <div className="text-muted-foreground max-w-[20rem] text-xs">
                          {r.note}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <Badge
                        variant={r.source === "manual" ? "neutral" : "default"}
                      >
                        {r.sourceLabel}
                      </Badge>
                    </td>
                    <td className="text-muted-foreground px-4 py-3 align-top text-xs">
                      {r.owner || "—"}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <StatusChip tone={FRESHNESS_TONE[r.freshness]}>
                        {FRESHNESS_LABEL[r.freshness]}
                        {r.validUntil ? ` · ${r.validUntil}` : ""}
                      </StatusChip>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TableCard>
      )}

      {/* Controls with no evidence (the gap list) */}
      {hub.missing.length > 0 && (
        <div className="mt-5">
          <button
            type="button"
            onClick={() => setShowMissing((s) => !s)}
            aria-expanded={showMissing}
            aria-controls="iso-evidence-missing"
            className="text-foreground inline-flex items-center gap-1.5 text-sm font-semibold"
          >
            {showMissing ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
            <FileWarning className="text-warning h-4 w-4" />
            {hub.missing.length} applicable control
            {hub.missing.length === 1 ? "" : "s"} with no evidence
          </button>
          {showMissing && (
            <div
              id="iso-evidence-missing"
              className="mt-2 flex flex-wrap gap-2"
            >
              {hub.missing.map((m) => (
                <Link
                  key={m.code}
                  href={`/iso/soa/${m.code}`}
                  className="border-border bg-card hover:bg-surface-muted rounded-card inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs"
                  title={m.title}
                >
                  <Paperclip className="text-text-tertiary h-3 w-3" />
                  <span className="font-mono font-semibold">{m.code}</span>
                  <span className="text-muted-foreground max-w-[12rem] truncate">
                    {m.title}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
