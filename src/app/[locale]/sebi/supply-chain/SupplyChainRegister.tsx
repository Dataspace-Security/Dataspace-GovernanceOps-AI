"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";
import { Button, StatusChip } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import { MasterDetail } from "@/components/MasterDetail";
import {
  SUPPLY_CHAIN_KIND_LABEL,
  SBOM_CONTENT_FIELDS,
  type SupplyChainKind,
} from "@/lib/sebi/supply-chain";
import { csrfHeaders } from "@/lib/csrf";

export type SupplyChainRow = {
  id: string;
  name: string;
  kind: SupplyChainKind;
  critical: boolean;
  sbomObtained: boolean;
  sbomRef: string | null;
  concentrationRisk: boolean;
  lastReviewedAt: string | null;
  notes: string | null;
};

const KINDS: SupplyChainKind[] = ["vendor", "software"];

function dateInput(iso: string | null): string {
  return iso ? new Date(iso).toISOString().slice(0, 10) : "";
}
function toIso(d: string): string | null {
  return d ? new Date(d + "T00:00:00.000Z").toISOString() : null;
}

/**
 * Supply-chain & SBOM register as a master–detail explorer (mirrors the VAPT/CCI
 * registers): a searchable list of suppliers/products on the left, the selected
 * entry's live editor on the right. Create lives in a right-side Drawer.
 */
export function SupplyChainRegister({ rows }: { rows: SupplyChainRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<SupplyChainKind>("vendor");
  const [critical, setCritical] = useState(false);
  const [busy, setBusy] = useState(false);

  async function create() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/sebi/supply-chain", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ name: name.trim(), kind, critical }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Entry added");
      setName("");
      setCritical(false);
      setOpen(false);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const cls =
    "border-border focus:ring-primary/30 rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

  return (
    <div className="mt-6">
      <div className="mb-3 flex justify-end">
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="mr-1 h-4 w-4" /> New supplier / product
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="New supplier / product"
        title="New supplier / product"
        subtitle="GV.SC — a third-party provider or software product in scope"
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
            <Button size="sm" onClick={create} disabled={busy || !name.trim()}>
              {busy ? "…" : "Add entry"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium">
            Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Vendor or software name"
              className={cls}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Type
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as SupplyChainKind)}
              className={cls}
            >
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {SUPPLY_CHAIN_KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={critical}
              onChange={(e) => setCritical(e.target.checked)}
            />
            Serves core/critical activities
          </label>
        </div>
      </Drawer>

      {rows.length === 0 ? (
        <p className="text-muted-foreground mt-4 text-sm">
          No suppliers or software products tracked yet. Add your third-party
          providers and record SBOM status + concentration risk.
        </p>
      ) : (
        <MasterDetail
          items={rows}
          getId={(r) => r.id}
          search={(r, q) =>
            `${r.name} ${SUPPLY_CHAIN_KIND_LABEL[r.kind]}`
              .toLowerCase()
              .includes(q)
          }
          searchPlaceholder="Search suppliers / products"
          renderRow={(r, active) => {
            const dot = r.concentrationRisk
              ? "bg-danger"
              : r.critical && !r.sbomObtained
                ? "bg-warning"
                : r.sbomObtained
                  ? "bg-success"
                  : "bg-text-tertiary";
            return (
              <span className="flex items-start gap-2">
                <span
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${dot}`}
                  aria-hidden
                />
                <span className="min-w-0 flex-1">
                  <span
                    className={
                      active
                        ? "text-accent-foreground block truncate text-[13px] font-medium"
                        : "block truncate text-[13px] font-medium"
                    }
                  >
                    {r.name}
                  </span>
                  <span className="text-muted-foreground block truncate text-xs">
                    {SUPPLY_CHAIN_KIND_LABEL[r.kind]}
                    {r.critical ? " · critical" : ""}
                  </span>
                </span>
              </span>
            );
          }}
          renderDetail={(r) => (
            <SupplyChainDetail row={r} onChanged={() => router.refresh()} />
          )}
        />
      )}
    </div>
  );
}

/**
 * Right-pane detail for the selected entry — header summary + the live editor.
 * MasterDetail re-mounts this by row id, so the editor resets per selection.
 */
function SupplyChainDetail({
  row: r,
  onChanged,
}: {
  row: SupplyChainRow;
  onChanged: () => void;
}) {
  return (
    <div className="p-6">
      <div className="mb-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-bold tracking-tight">{r.name}</h2>
          {r.critical && <StatusChip tone="risk">Critical</StatusChip>}
          <StatusChip tone={r.sbomObtained ? "ok" : "bad"}>
            {r.sbomObtained ? "SBOM obtained" : "No SBOM"}
          </StatusChip>
          {r.concentrationRisk && (
            <StatusChip tone="bad">Concentration risk</StatusChip>
          )}
        </div>
        <p className="text-text-tertiary mt-0.5 text-xs">
          {SUPPLY_CHAIN_KIND_LABEL[r.kind]}
          {r.lastReviewedAt
            ? ` · reviewed ${new Date(r.lastReviewedAt).toLocaleDateString()}`
            : ""}
        </p>
      </div>
      <SupplyChainEditor row={r} onChanged={onChanged} />
    </div>
  );
}

function SupplyChainEditor({
  row: r,
  onChanged,
}: {
  row: SupplyChainRow;
  onChanged: () => void;
}) {
  const [critical, setCritical] = useState(r.critical);
  const [sbomObtained, setSbomObtained] = useState(r.sbomObtained);
  const [sbomRef, setSbomRef] = useState(r.sbomRef ?? "");
  const [concentrationRisk, setConcentrationRisk] = useState(
    r.concentrationRisk,
  );
  const [reviewed, setReviewed] = useState(dateInput(r.lastReviewedAt));
  const [notes, setNotes] = useState(r.notes ?? "");
  const [busy, setBusy] = useState(false);

  const cls =
    "border-border focus:ring-primary/30 rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

  async function save() {
    setBusy(true);
    try {
      const res = await fetch(`/api/sebi/supply-chain/${r.id}`, {
        method: "PATCH",
        headers: { ...csrfHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          critical,
          sbomObtained,
          sbomRef: sbomRef.trim() || null,
          concentrationRisk,
          lastReviewedAt: toIso(reviewed),
          notes: notes.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Saved");
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Delete this entry?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/sebi/supply-chain/${r.id}`, {
        method: "DELETE",
        headers: { ...csrfHeaders() },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Deleted");
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-border/60 mt-4 border-t pt-4">
      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2 text-xs font-medium">
          <input
            type="checkbox"
            checked={critical}
            onChange={(e) => setCritical(e.target.checked)}
          />
          Critical
        </label>
        <label className="flex items-center gap-2 text-xs font-medium">
          <input
            type="checkbox"
            checked={sbomObtained}
            onChange={(e) => setSbomObtained(e.target.checked)}
          />
          SBOM obtained
        </label>
        <label className="flex items-center gap-2 text-xs font-medium">
          <input
            type="checkbox"
            checked={concentrationRisk}
            onChange={(e) => setConcentrationRisk(e.target.checked)}
          />
          Concentration risk
        </label>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-medium">
          SBOM reference / link
          <input
            value={sbomRef}
            onChange={(e) => setSbomRef(e.target.value)}
            placeholder="https://… or document ref"
            className={cls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Last reviewed
          <input
            type="date"
            value={reviewed}
            onChange={(e) => setReviewed(e.target.value)}
            className={cls}
          />
        </label>
      </div>

      <label className="mt-3 flex flex-col gap-1 text-xs font-medium">
        Notes
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className={cls}
        />
      </label>

      <details className="text-text-tertiary mt-3 text-xs">
        <summary className="cursor-pointer">
          Required SBOM contents (GV.SC.S5)
        </summary>
        <ul className="mt-1 list-disc pl-5">
          {SBOM_CONTENT_FIELDS.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </details>

      <div className="mt-4 flex items-center gap-2">
        <Button onClick={save} disabled={busy}>
          {busy ? "…" : "Save"}
        </Button>
        <Button onClick={remove} disabled={busy} variant="ghost">
          Delete
        </Button>
      </div>
    </div>
  );
}
