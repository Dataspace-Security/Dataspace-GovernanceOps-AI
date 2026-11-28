"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, StatusChip, Badge } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import { Plus, Trash2, Paperclip, Plug } from "lucide-react";
import {
  FRESHNESS_TONE,
  FRESHNESS_LABEL,
  type Freshness,
} from "@/lib/iso/control-file";
import { getProvider } from "@/lib/connectors/registry";
import { csrfHeaders } from "@/lib/csrf";

type Item = {
  id: string;
  label: string;
  url: string | null;
  note: string | null;
  source: string;
  validUntil: string | null;
  freshness: Freshness;
};

type ConnectorItem = {
  evidenceId: string;
  label: string;
  provider: string;
  providerLabel: string;
  note: string | null;
  collectedAt: string;
};

const providerLabel = (key: string) => getProvider(key)?.label ?? key;

export function IsoControlEvidencePanel({
  controlCode,
  items,
}: {
  controlCode: string;
  items: Item[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [validUntil, setValidUntil] = useState("");

  // Connector picker state
  const [connOpen, setConnOpen] = useState(false);
  const [connLoading, setConnLoading] = useState(false);
  const [connItems, setConnItems] = useState<ConnectorItem[]>([]);
  const [connError, setConnError] = useState<string | null>(null);

  async function openConnectors() {
    setConnOpen(true);
    setConnLoading(true);
    setConnError(null);
    try {
      const res = await fetch("/api/iso/soa/evidence/connectors");
      const b = await res.json().catch(() => null);
      if (res.ok) setConnItems(b.items ?? []);
      else setConnError(b?.error ?? "Could not load connector evidence.");
    } finally {
      setConnLoading(false);
    }
  }

  async function attachConnector(evidenceId: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/iso/soa/evidence", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ controlCode, connectorEvidenceId: evidenceId }),
      });
      if (res.ok) {
        setConnOpen(false);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function add() {
    if (!label.trim()) {
      setError("A label is required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/soa/evidence", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          controlCode,
          label,
          url: url || undefined,
          validUntil: validUntil || null,
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add evidence.");
        return;
      }
      setLabel("");
      setUrl("");
      setValidUntil("");
      setOpen(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/soa/evidence/${id}`, {
        method: "DELETE",
        headers: { ...csrfHeaders() },
      });
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Paperclip className="h-4 w-4" /> Evidence ({items.length})
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={openConnectors}>
            <Plug className="mr-1 h-4 w-4" /> From connector
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setError(null);
              setOpen(true);
            }}
          >
            <Plus className="mr-1 h-4 w-4" /> Add evidence
          </Button>
        </div>
      </div>

      <Drawer
        open={connOpen}
        onClose={() => setConnOpen(false)}
        ariaLabel="Attach connector evidence"
        title="From connector"
        subtitle="Evidence collected automatically by your connectors"
      >
        {connLoading ? (
          <p className="text-muted-foreground text-sm">Loading…</p>
        ) : connError ? (
          <p className="text-danger text-sm">{connError}</p>
        ) : connItems.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No connector evidence yet. Connect &amp; sync integrations under
            Admin → Integrations.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {connItems.map((ci) => (
              <div
                key={ci.evidenceId}
                className="rounded-card border-border bg-surface-muted flex flex-wrap items-center gap-3 border p-3"
              >
                <Badge variant="default">{ci.providerLabel}</Badge>
                <span className="min-w-0 flex-1 text-sm font-medium">
                  {ci.label}
                </span>
                <span className="text-muted-foreground text-xs">
                  {ci.collectedAt}
                </span>
                <Button
                  size="sm"
                  onClick={() => attachConnector(ci.evidenceId)}
                  disabled={busy}
                >
                  Attach
                </Button>
              </div>
            ))}
          </div>
        )}
      </Drawer>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Add evidence"
        title="Add evidence"
        subtitle="Link a document, record or reference to this control"
        footer={
          <>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setOpen(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button size="sm" onClick={add} disabled={busy}>
              {busy ? "Saving…" : "Add evidence"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Label
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Access Control Policy v3"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Link (optional)
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://…"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Next review / expiry (optional)
            <input
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-3 py-2 text-sm"
            />
          </label>
        </div>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {items.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No evidence linked to this control yet.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((ev) => (
            <div
              key={ev.id}
              className="rounded-card border-border bg-card flex flex-wrap items-center gap-3 border p-3"
            >
              {ev.source !== "manual" && (
                <Badge variant="default">{providerLabel(ev.source)}</Badge>
              )}
              <span className="min-w-0 flex-1">
                {ev.url ? (
                  <a
                    href={ev.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary text-sm font-medium hover:underline"
                  >
                    {ev.label}
                  </a>
                ) : (
                  <span className="text-sm font-medium">{ev.label}</span>
                )}
                {ev.note && (
                  <span className="text-muted-foreground block text-xs">
                    {ev.note}
                  </span>
                )}
              </span>
              <StatusChip tone={FRESHNESS_TONE[ev.freshness]}>
                {FRESHNESS_LABEL[ev.freshness]}
                {ev.validUntil ? ` · ${ev.validUntil}` : ""}
              </StatusChip>
              <button
                type="button"
                onClick={() => remove(ev.id)}
                disabled={busy}
                className="text-danger inline-flex items-center gap-1 text-xs"
                aria-label="Remove evidence"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
