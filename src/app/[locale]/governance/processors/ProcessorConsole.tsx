"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { Card, Button, Input, StatusChip } from "@/components/ui";
import { FLOW_DOWN_OBLIGATIONS, type DpaState } from "@/lib/processor/dpa";
import { csrfHeaders } from "@/lib/csrf";
import type { ProcessorRow } from "@/lib/processor/queries";

const STATE_TONE: Record<DpaState, "ok" | "risk" | "bad"> = {
  active: "ok",
  expiring_soon: "risk",
  expired: "bad",
  missing: "bad",
};
const STATE_LABEL: Record<DpaState, string> = {
  active: "DPA active",
  expiring_soon: "Expiring soon",
  expired: "Expired",
  missing: "No valid DPA",
};
const STATUSES = ["none", "drafting", "sent", "signed", "expired"] as const;

// EN-6: Franchise Trust Score band → chip tone (high = healthy).
const BAND_TONE: Record<"high" | "med" | "low", "ok" | "risk" | "bad"> = {
  high: "ok",
  med: "risk",
  low: "bad",
};

export function ProcessorConsole({
  processors,
}: {
  processors: ProcessorRow[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function saveDpa(vendorId: string, body: object) {
    setBusy(true);
    try {
      const res = await fetch("/api/vendor-dpa", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ vendorId, ...body }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      toast.success("DPA updated");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function addSub(vendorId: string, name: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/sub-processor", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ vendorId, name }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function delSub(id: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/sub-processor", {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed");
      }
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 flex flex-col gap-3">
      <div className="flex justify-end">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- CSV download */}
        <a
          href="/api/processor-export"
          className="border-border hover:bg-surface-muted inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold"
        >
          Export register CSV
        </a>
      </div>

      {processors.map((p) => (
        <Card key={p.id} className="p-0">
          <button
            type="button"
            onClick={() => setOpen(open === p.id ? null : p.id)}
            className="flex w-full items-center gap-3 px-4 py-3 text-left"
          >
            <span className="min-w-0 flex-1 font-semibold">{p.name}</span>
            {p.isFranchise && <StatusChip tone="idle">Franchise</StatusChip>}
            {p.isFranchise && p.trustScore !== null && p.band && (
              <StatusChip tone={BAND_TONE[p.band]}>
                Trust {p.trustScore}
              </StatusChip>
            )}
            {p.processesPII && (
              <StatusChip tone="idle">Processes PII</StatusChip>
            )}
            <StatusChip tone={STATE_TONE[p.state]}>
              {STATE_LABEL[p.state]}
            </StatusChip>
            <ChevronDown
              className={`text-muted-foreground h-4 w-4 transition ${open === p.id ? "rotate-180" : ""}`}
            />
          </button>

          {open === p.id && (
            <div className="border-border space-y-4 border-t px-4 py-4">
              <DpaEditor
                row={p}
                busy={busy}
                onSave={(body) => saveDpa(p.id, body)}
              />
              <SubProcessors
                row={p}
                busy={busy}
                onAdd={(name) => addSub(p.id, name)}
                onDelete={delSub}
              />
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

function DpaEditor({
  row,
  busy,
  onSave,
}: {
  row: ProcessorRow;
  busy: boolean;
  onSave: (body: object) => void;
}) {
  const [status, setStatus] = useState(row.dpa?.status ?? "none");
  const [expiry, setExpiry] = useState(row.dpa?.expiryDate ?? "");
  const [doc, setDoc] = useState(row.dpa?.documentUrl ?? "");
  const [flowDowns, setFlowDowns] = useState<string[]>(
    row.dpa?.flowDowns ?? [],
  );

  const toggle = (key: string) =>
    setFlowDowns((f) =>
      f.includes(key) ? f.filter((k) => k !== key) : [...f, key],
    );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium">
          DPA status
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="border-border bg-card mt-1 block h-9 rounded-md border px-2 text-sm capitalize"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Expiry date
          <input
            type="date"
            value={expiry}
            onChange={(e) => setExpiry(e.target.value)}
            className="border-border bg-card mt-1 block h-9 rounded-md border px-2 text-sm"
          />
        </label>
        <label className="min-w-[14rem] flex-1 text-sm font-medium">
          Document URL
          <Input
            value={doc}
            onChange={(e) => setDoc(e.target.value)}
            placeholder="https://…"
            className="mt-1"
          />
        </label>
      </div>

      <div>
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          Flow-down obligations
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {FLOW_DOWN_OBLIGATIONS.map((o) => (
            <button
              key={o.key}
              type="button"
              onClick={() => toggle(o.key)}
              className={
                flowDowns.includes(o.key)
                  ? "bg-primary text-primary-foreground rounded-full px-2.5 py-1 text-xs font-semibold"
                  : "border-border text-muted-foreground rounded-full border px-2.5 py-1 text-xs font-semibold"
              }
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <Button
        onClick={() =>
          onSave({
            status,
            expiryDate: expiry ? new Date(expiry).toISOString() : null,
            documentUrl: doc || null,
            flowDowns,
          })
        }
        disabled={busy}
      >
        Save DPA
      </Button>
    </div>
  );
}

function SubProcessors({
  row,
  busy,
  onAdd,
  onDelete,
}: {
  row: ProcessorRow;
  busy: boolean;
  onAdd: (name: string) => void;
  onDelete: (id: string) => void;
}) {
  const [name, setName] = useState("");
  return (
    <div className="border-border border-t pt-3">
      <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
        Sub-processors
      </p>
      <ul className="mt-2 space-y-1.5">
        {row.subProcessors.map((s) => (
          <li key={s.id} className="flex items-center gap-2 text-sm">
            <span className="min-w-0 flex-1">{s.name}</span>
            <button
              type="button"
              onClick={() => onDelete(s.id)}
              disabled={busy}
              aria-label="Remove sub-processor"
              className="text-muted-foreground hover:text-danger"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
        {row.subProcessors.length === 0 && (
          <li className="text-text-tertiary text-sm">None recorded.</li>
        )}
      </ul>
      <div className="mt-2 flex items-center gap-2">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Sub-processor name"
          className="h-9"
        />
        <Button
          variant="secondary"
          disabled={busy || !name}
          onClick={() => {
            onAdd(name);
            setName("");
          }}
        >
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>
    </div>
  );
}
