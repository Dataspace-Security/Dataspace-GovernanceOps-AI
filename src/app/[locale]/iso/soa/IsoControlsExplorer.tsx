"use client";

import { useMemo, useState } from "react";
import { useRouter, Link } from "@/i18n/navigation";
import { Button, Input, StatusChip } from "@/components/ui";
import { SOA_STATUSES } from "@/lib/iso/soa";
import {
  Check,
  Sparkles,
  Paperclip,
  Trash2,
  Plus,
  Search,
  ArrowUpRight,
} from "lucide-react";
import { getProvider } from "@/lib/connectors/registry";
import { csrfHeaders } from "@/lib/csrf";

const providerLabel = (key: string) => getProvider(key)?.label ?? key;

type EvidenceRef = {
  id: string;
  label: string;
  url: string | null;
  note: string | null;
  source: string;
};

type Row = {
  code: string;
  theme: string;
  themeLabel: string;
  title: string;
  intent: string;
  applicable: boolean;
  justification: string;
  status: string;
  owner: string;
  evidence: EvidenceRef[];
};

const STATUS_LABEL: Record<string, string> = {
  planned: "Planned",
  in_progress: "In progress",
  implemented: "Implemented",
  not_applicable: "Not applicable",
};

type Tone = "ok" | "risk" | "bad" | "idle";

const rowDot = (r: Row): string =>
  !r.applicable
    ? "bg-text-tertiary"
    : r.status === "implemented"
      ? "bg-success"
      : r.status === "in_progress"
        ? "bg-warning"
        : "bg-primary/60";

const statusTone = (applicable: boolean, status: string): Tone =>
  !applicable
    ? "idle"
    : status === "implemented"
      ? "ok"
      : status === "in_progress"
        ? "risk"
        : "idle";

/**
 * Master–detail explorer for the 93 Annex A controls: a searchable list on the
 * left, the full editor for the selected control on the right. Reuses the same
 * APIs as the legacy SoA editor (PATCH /api/iso/soa, evidence, ai-draft).
 */
export function IsoControlsExplorer({ controls }: { controls: Row[] }) {
  const [query, setQuery] = useState("");
  const [selectedCode, setSelectedCode] = useState(controls[0]?.code ?? null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return controls;
    return controls.filter(
      (c) =>
        c.code.toLowerCase().includes(q) || c.title.toLowerCase().includes(q),
    );
  }, [controls, query]);

  const themes = useMemo(
    () => Array.from(new Set(filtered.map((c) => c.theme))),
    [filtered],
  );

  const selected =
    controls.find((c) => c.code === selectedCode) ?? filtered[0] ?? null;

  return (
    <div className="rounded-card border-border bg-card shadow-card flex h-[72vh] min-h-[540px] overflow-hidden border">
      {/* Master: searchable control list */}
      <div className="border-border flex w-[300px] shrink-0 flex-col border-r">
        <div className="border-border border-b p-3">
          <div className="border-border bg-surface-muted focus-within:border-primary rounded-btn flex items-center gap-2 border px-2.5 py-1.5">
            <Search className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search controls"
              className="placeholder:text-muted-foreground w-full bg-transparent text-sm outline-none"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {themes.map((theme) => {
            const rows = filtered.filter((c) => c.theme === theme);
            return (
              <div key={theme} className="mb-2">
                <p className="text-text-tertiary px-2 py-1 text-[10px] font-semibold tracking-wider uppercase">
                  {rows[0].themeLabel} · {rows.length}
                </p>
                {rows.map((r) => {
                  const active = r.code === selected?.code;
                  return (
                    <button
                      key={r.code}
                      type="button"
                      onClick={() => setSelectedCode(r.code)}
                      className={
                        active
                          ? "bg-accent rounded-btn flex w-full items-center gap-2 px-2 py-2 text-left"
                          : "hover:bg-surface-muted rounded-btn flex w-full items-center gap-2 px-2 py-2 text-left transition"
                      }
                    >
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${rowDot(r)}`}
                        aria-hidden
                      />
                      <span
                        className={
                          active
                            ? "text-accent-foreground w-12 shrink-0 font-mono text-[11px] font-semibold"
                            : "text-primary w-12 shrink-0 font-mono text-[11px] font-semibold"
                        }
                      >
                        {r.code}
                      </span>
                      <span
                        className={
                          active
                            ? "text-accent-foreground min-w-0 flex-1 truncate text-[13px] font-medium"
                            : "min-w-0 flex-1 truncate text-[13px]"
                        }
                      >
                        {r.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}
          {filtered.length === 0 && (
            <p className="text-muted-foreground px-2 py-6 text-center text-sm">
              No controls match “{query}”.
            </p>
          )}
        </div>
      </div>

      {/* Detail: full editor for the selected control */}
      <div className="min-w-0 flex-1 overflow-y-auto">
        {selected ? (
          <ControlDetail key={selected.code} row={selected} />
        ) : (
          <div className="text-muted-foreground grid h-full place-items-center text-sm">
            Select a control to view its detail.
          </div>
        )}
      </div>
    </div>
  );
}

function ControlDetail({ row }: { row: Row }) {
  const router = useRouter();
  const [applicable, setApplicable] = useState(row.applicable);
  const [status, setStatus] = useState(row.status);
  const [justification, setJustification] = useState(row.justification);
  const [owner, setOwner] = useState(row.owner);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [draftNote, setDraftNote] = useState<string | null>(null);
  const [evAdding, setEvAdding] = useState(false);
  const [evLabel, setEvLabel] = useState("");
  const [evUrl, setEvUrl] = useState("");
  const [evBusy, setEvBusy] = useState(false);

  async function addEvidence() {
    if (!evLabel.trim()) return;
    setEvBusy(true);
    const res = await fetch("/api/iso/soa/evidence", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json", ...csrfHeaders() },
      body: JSON.stringify({
        controlCode: row.code,
        label: evLabel,
        url: evUrl || undefined,
      }),
    });
    setEvBusy(false);
    if (res.ok) {
      setEvLabel("");
      setEvUrl("");
      setEvAdding(false);
      router.refresh();
    }
  }

  async function removeEvidence(id: string) {
    setEvBusy(true);
    const res = await fetch(`/api/iso/soa/evidence/${id}`, {
      method: "DELETE",
      headers: { ...csrfHeaders() },
    });
    setEvBusy(false);
    if (res.ok) router.refresh();
  }

  async function aiDraft() {
    setDrafting(true);
    setDraftNote(null);
    try {
      const res = await fetch("/api/iso/soa/ai-draft", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ controlCode: row.code, applicable }),
      });
      const b = await res.json().catch(() => null);
      if (res.ok && b?.text) {
        setJustification(b.text);
        setDraftNote(b.ai ? "AI draft — review & edit" : "Draft inserted");
      } else {
        setDraftNote(b?.error ?? "Could not draft");
      }
    } finally {
      setDrafting(false);
    }
  }

  const dirty =
    applicable !== row.applicable ||
    status !== row.status ||
    justification !== row.justification ||
    owner !== row.owner;

  async function save() {
    setBusy(true);
    setSaved(false);
    const res = await fetch("/api/iso/soa", {
      method: "PATCH",
      credentials: "include",
      headers: { "content-type": "application/json", ...csrfHeaders() },
      body: JSON.stringify({
        controlCode: row.code,
        applicable,
        status,
        justification,
        owner: owner || null,
      }),
    });
    setBusy(false);
    if (res.ok) {
      setSaved(true);
      router.refresh();
      setTimeout(() => setSaved(false), 1500);
    }
  }

  const needsJustification = !applicable && justification.trim().length === 0;

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-1 flex items-center gap-2">
        <span className="text-primary font-mono text-sm font-semibold">
          {row.code}
        </span>
        <span className="text-text-tertiary text-xs">{row.themeLabel}</span>
        <StatusChip
          className="ml-auto"
          tone={statusTone(applicable, status)}
          icon={applicable ? <Check /> : undefined}
        >
          {applicable ? STATUS_LABEL[status] : "Not applicable"}
        </StatusChip>
      </div>
      <h2 className="text-xl font-bold tracking-tight">{row.title}</h2>
      {row.intent && (
        <p className="text-muted-foreground mt-1 text-sm">{row.intent}</p>
      )}
      <Link
        href={`/iso/soa/${row.code}`}
        className="text-primary mt-2 inline-flex items-center gap-1 text-xs font-semibold"
      >
        Open full control file <ArrowUpRight className="h-3.5 w-3.5" />
      </Link>

      {/* Controls row */}
      <div className="border-border mt-5 flex flex-wrap items-center gap-4 border-t border-b py-4">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={applicable}
            onChange={(e) => setApplicable(e.target.checked)}
          />
          Applicable
        </label>
        <label className="text-muted-foreground flex items-center gap-2 text-sm">
          Status
          <select
            value={status}
            disabled={!applicable}
            onChange={(e) => setStatus(e.target.value)}
            className="border-border bg-card rounded-btn text-foreground border px-2 py-1.5 text-sm disabled:opacity-50"
          >
            {SOA_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-muted-foreground flex items-center gap-2 text-sm">
          Owner
          <input
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
            placeholder="e.g. CISO"
            className="border-border bg-card rounded-btn text-foreground w-36 border px-2 py-1.5 text-sm"
          />
        </label>
      </div>

      {/* Justification */}
      <p className="text-text-tertiary mt-5 mb-1.5 text-[11px] font-semibold tracking-wide uppercase">
        Applicability &amp; justification
      </p>
      <textarea
        value={justification}
        onChange={(e) => setJustification(e.target.value)}
        rows={4}
        placeholder={
          applicable
            ? "Justification for inclusion (and how it's implemented)…"
            : "Justification for excluding this control…"
        }
        className="border-border bg-surface-muted rounded-card w-full border px-3 py-2.5 text-sm"
      />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <Button size="sm" onClick={save} disabled={busy || !dirty}>
          {busy ? "Saving…" : "Save changes"}
        </Button>
        <button
          type="button"
          onClick={aiDraft}
          disabled={drafting}
          className="text-primary inline-flex items-center gap-1 text-xs font-semibold disabled:opacity-50"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {drafting ? "Drafting…" : "AI draft"}
        </button>
        {draftNote && (
          <span className="text-muted-foreground text-xs">{draftNote}</span>
        )}
        {saved && (
          <span className="text-success inline-flex items-center gap-1 text-xs">
            <Check className="h-3.5 w-3.5" /> Saved
          </span>
        )}
        {needsJustification && (
          <span className="text-warning text-xs">
            Exclusion needs a justification
          </span>
        )}
      </div>

      {/* Evidence */}
      <p className="text-text-tertiary mt-6 mb-2 text-[11px] font-semibold tracking-wide uppercase">
        Evidence
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Paperclip className="text-text-tertiary h-3.5 w-3.5" />
        {row.evidence.length === 0 && (
          <span className="text-text-tertiary text-xs">No evidence yet</span>
        )}
        {row.evidence.map((ev) => (
          <span
            key={ev.id}
            className="border-border bg-surface-muted inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs"
          >
            {ev.source !== "manual" && (
              <span className="text-primary font-semibold">
                {providerLabel(ev.source)}:
              </span>
            )}
            {ev.url ? (
              <a
                href={ev.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary font-medium hover:underline"
              >
                {ev.label}
              </a>
            ) : (
              <span className="font-medium">{ev.label}</span>
            )}
            <button
              type="button"
              onClick={() => removeEvidence(ev.id)}
              disabled={evBusy}
              className="text-danger"
              aria-label="Remove evidence"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </span>
        ))}
        {evAdding ? (
          <span className="flex flex-wrap items-center gap-1">
            <Input
              value={evLabel}
              onChange={(e) => setEvLabel(e.target.value)}
              placeholder="Label"
              className="h-8 w-32 text-xs"
            />
            <Input
              type="url"
              value={evUrl}
              onChange={(e) => setEvUrl(e.target.value)}
              placeholder="https://… (optional)"
              className="h-8 w-48 text-xs"
            />
            <Button size="sm" onClick={addEvidence} disabled={evBusy}>
              Add
            </Button>
            <button
              type="button"
              onClick={() => setEvAdding(false)}
              className="text-muted-foreground text-xs"
            >
              Cancel
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setEvAdding(true)}
            className="text-primary inline-flex items-center gap-0.5 text-xs font-semibold"
          >
            <Plus className="h-3 w-3" /> Add evidence
          </button>
        )}
      </div>
    </div>
  );
}
