"use client";

import { useMemo, useState } from "react";
import { StatusChip, Progress, TableCard, DataTable } from "@/components/ui";
import type { Column } from "@/components/ui";
import { GaugeRing, StatRibbon, Timeline } from "@/components/ui-kit";
import { getProvider } from "@/lib/connectors/registry";
import { Download, Paperclip, AlertTriangle, FileText } from "lucide-react";
import { IsoControlsExplorer } from "./IsoControlsExplorer";
import { IsoSoaBulkDraft } from "./IsoSoaBulkDraft";
import { IsoCapaBoard } from "../capa/IsoCapaBoard";
import type { Nonconformity } from "@/lib/iso/capa";

type Controls = React.ComponentProps<typeof IsoControlsExplorer>["controls"];

type EvidenceItem = {
  id: string;
  controlCode: string;
  label: string;
  url: string | null;
  source: string;
  validUntil: string | null;
  createdAt: string;
};

type HubProps = {
  controls: Controls;
  summary: {
    completenessPct: number;
    applicable: number;
    implementedPct: number;
    excluded: number;
  };
  coverage: { withEvidence: number; applicable: number };
  staleEvidence: number;
  unjustifiedExclusions: number;
  missingCount: number;
  evidence: EvidenceItem[];
  findings: Nonconformity[];
};

type TabId = "overview" | "controls" | "evidence" | "findings" | "activity";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";
const pctTone = (p: number): "ok" | "risk" | "bad" =>
  p >= 80 ? "ok" : p >= 50 ? "risk" : "bad";
const providerLabel = (key: string) =>
  key === "manual" ? "Manual" : (getProvider(key)?.label ?? key);

export function IsoControlsHub({
  controls,
  summary,
  coverage,
  staleEvidence,
  unjustifiedExclusions,
  missingCount,
  evidence,
  findings,
}: HubProps) {
  const [tab, setTab] = useState<TabId>("controls");

  const implementedCount = useMemo(
    () =>
      controls.filter((c) => c.applicable && c.status === "implemented").length,
    [controls],
  );
  const openFindings = findings.filter((f) => f.isOpen).length;

  const tabs: { id: TabId; label: string; badge?: number }[] = [
    { id: "overview", label: "Overview" },
    { id: "controls", label: "Controls" },
    { id: "evidence", label: "Evidence", badge: evidence.length },
    { id: "findings", label: "Findings", badge: openFindings },
    { id: "activity", label: "Activity" },
  ];

  return (
    <div>
      {/* Header */}
      <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">
            Annex A controls
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {summary.applicable} of 93 applicable · {implementedCount}{" "}
            implemented
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <IsoSoaBulkDraft missingCount={missingCount} />
          <a
            href="/api/iso/soa.csv"
            className="rounded-btn border-border hover:bg-surface-muted inline-flex items-center gap-1.5 border px-3 py-2 text-sm font-semibold"
          >
            <Download className="h-4 w-4" /> Export SoA (CSV)
          </a>
        </div>
      </div>

      {/* Tab bar */}
      <div
        role="tablist"
        className="border-border mb-5 flex flex-wrap gap-6 border-b text-sm"
      >
        {tabs.map((t) => {
          const active = t.id === tab;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={
                active
                  ? "border-primary text-primary -mb-px flex items-center gap-2 border-b-2 pb-2.5 font-semibold"
                  : "text-muted-foreground hover:text-foreground -mb-px flex items-center gap-2 border-b-2 border-transparent pb-2.5"
              }
            >
              {t.label}
              {t.badge != null && t.badge > 0 && (
                <span
                  className={
                    t.id === "findings"
                      ? "bg-danger-bg text-danger rounded-full px-1.5 text-[11px] font-semibold"
                      : "bg-surface-muted text-muted-foreground rounded-full px-1.5 text-[11px] font-semibold"
                  }
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab panels */}
      {tab === "overview" && (
        <OverviewTab
          controls={controls}
          summary={summary}
          coverage={coverage}
          staleEvidence={staleEvidence}
          unjustifiedExclusions={unjustifiedExclusions}
        />
      )}
      {tab === "controls" && <IsoControlsExplorer controls={controls} />}
      {tab === "evidence" && <EvidenceTab evidence={evidence} />}
      {tab === "findings" && <FindingsTab findings={findings} />}
      {tab === "activity" && (
        <ActivityTab evidence={evidence} findings={findings} />
      )}
    </div>
  );
}

function OverviewTab({
  controls,
  summary,
  coverage,
  staleEvidence,
  unjustifiedExclusions,
}: {
  controls: Controls;
  summary: HubProps["summary"];
  coverage: HubProps["coverage"];
  staleEvidence: number;
  unjustifiedExclusions: number;
}) {
  const themes = useMemo(() => {
    const map = new Map<
      string,
      { label: string; total: number; applicable: number; implemented: number }
    >();
    for (const c of controls) {
      const t = map.get(c.theme) ?? {
        label: c.themeLabel,
        total: 0,
        applicable: 0,
        implemented: 0,
      };
      t.total += 1;
      if (c.applicable) t.applicable += 1;
      if (c.applicable && c.status === "implemented") t.implemented += 1;
      map.set(c.theme, t);
    }
    return [...map.values()];
  }, [controls]);

  return (
    <div>
      <StatRibbon
        className="mb-6"
        lead={
          <>
            <GaugeRing
              pct={summary.completenessPct}
              size={76}
              thickness={0.13}
              arc={arcFor(summary.completenessPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {summary.completenessPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">SoA completeness</p>
              <p className="text-muted-foreground text-xs">
                applicable controls justified
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {staleEvidence > 0 && (
                  <StatusChip tone="risk">
                    {staleEvidence} stale evidence
                  </StatusChip>
                )}
                {unjustifiedExclusions > 0 && (
                  <StatusChip tone="risk">
                    {unjustifiedExclusions} exclusion
                    {unjustifiedExclusions === 1 ? "" : "s"} need justification
                  </StatusChip>
                )}
                {staleEvidence === 0 && unjustifiedExclusions === 0 && (
                  <StatusChip tone="ok">In good order</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Applicable", value: `${summary.applicable}/93` },
          { label: "Implemented", value: `${summary.implementedPct}%` },
          {
            label: "Evidence",
            value: `${coverage.withEvidence}/${coverage.applicable}`,
          },
          { label: "Excluded", value: String(summary.excluded) },
        ]}
      />

      <h2 className="mb-3 text-base font-bold">Annex A readiness by theme</h2>
      <div className="rounded-card border-border bg-card shadow-card flex flex-col gap-4 border p-6">
        {themes.map((t) => {
          const pct =
            t.applicable === 0
              ? 0
              : Math.round((t.implemented / t.applicable) * 100);
          return (
            <div key={t.label}>
              <div className="flex justify-between text-sm">
                <span className="font-medium">{t.label}</span>
                <span className="text-muted-foreground tabular-nums">
                  {t.implemented}/{t.applicable} implemented · {t.total}{" "}
                  controls
                </span>
              </div>
              <Progress value={pct} tone={pctTone(pct)} className="mt-1.5" />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EvidenceTab({ evidence }: { evidence: EvidenceItem[] }) {
  const columns: Column<EvidenceItem>[] = [
    {
      header: "Evidence",
      cell: (e) =>
        e.url ? (
          <a
            href={e.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary font-medium hover:underline"
          >
            {e.label}
          </a>
        ) : (
          <span className="font-medium">{e.label}</span>
        ),
    },
    {
      header: "Control",
      headClassName: "w-24",
      cell: (e) => (
        <span className="text-primary font-mono text-xs">{e.controlCode}</span>
      ),
    },
    {
      header: "Source",
      headClassName: "w-32",
      cell: (e) => (
        <span className="text-muted-foreground">{providerLabel(e.source)}</span>
      ),
    },
    {
      header: "Expires",
      headClassName: "w-28",
      cell: (e) => (
        <span className="text-muted-foreground tabular-nums">
          {e.validUntil ?? "—"}
        </span>
      ),
    },
  ];
  return (
    <TableCard>
      <DataTable
        columns={columns}
        rows={evidence}
        getKey={(e) => e.id}
        empty={
          <span>
            <Paperclip className="mx-auto mb-2 block h-5 w-5 opacity-40" />
            No evidence captured yet. Add evidence to controls in the Controls
            tab.
          </span>
        }
      />
    </TableCard>
  );
}

function FindingsTab({ findings }: { findings: Nonconformity[] }) {
  return <IsoCapaBoard items={findings} />;
}

function ActivityTab({
  evidence,
  findings,
}: {
  evidence: EvidenceItem[];
  findings: Nonconformity[];
}) {
  const items = useMemo(() => {
    const evItems = evidence.map((e) => ({
      at: e.createdAt,
      tone: "primary" as const,
      body: (
        <span>
          <FileText className="mr-1 inline h-3.5 w-3.5 align-[-2px]" />
          Evidence <span className="font-medium">{e.label}</span> added to{" "}
          <span className="font-mono">{e.controlCode}</span>
        </span>
      ),
    }));
    const fnItems = findings.map((f) => ({
      at: f.createdAt,
      tone: (f.isMajor ? "danger" : "warning") as "danger" | "warning",
      body: (
        <span>
          <AlertTriangle className="mr-1 inline h-3.5 w-3.5 align-[-2px]" />
          {f.classification} finding on{" "}
          <span className="font-mono">{f.ref}</span>
        </span>
      ),
    }));
    return [...evItems, ...fnItems]
      .sort((a, b) => (a.at < b.at ? 1 : -1))
      .slice(0, 15)
      .map((it) => ({
        tone: it.tone,
        body: it.body,
        time: it.at.slice(0, 10),
      }));
  }, [evidence, findings]);

  if (items.length === 0) {
    return (
      <div className="rounded-card border-border bg-card text-muted-foreground border p-12 text-center text-sm">
        No recent activity yet.
      </div>
    );
  }
  return (
    <div className="rounded-card border-border bg-card shadow-card border p-6">
      <Timeline items={items} />
    </div>
  );
}
