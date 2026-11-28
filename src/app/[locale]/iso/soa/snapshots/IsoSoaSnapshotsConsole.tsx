"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge, TableCard } from "@/components/ui";
import { Camera, Trash2 } from "lucide-react";
import { csrfHeaders } from "@/lib/csrf";

type Delta = {
  implemented: number;
  justified: number;
  completenessPct: number;
  implementedPct: number;
};

type Snapshot = {
  id: string;
  label: string;
  capturedAt: string;
  capturedBy: string | null;
  note: string | null;
  summary: {
    applicable: number;
    implemented: number;
    justified: number;
    completenessPct: number;
    implementedPct: number;
  };
  delta: Delta;
  changes: number;
  identical: boolean;
};

/** Render a "since this snapshot" delta chip (positive = improved since). */
function DeltaChip({ value, unit }: { value: number; unit?: string }) {
  if (value === 0)
    return <span className="text-text-tertiary text-xs">no change</span>;
  const up = value > 0;
  return (
    <span
      className={`text-xs font-semibold ${up ? "text-success" : "text-danger"}`}
    >
      {up ? "+" : ""}
      {value}
      {unit ?? ""} since
    </span>
  );
}

export function IsoSoaSnapshotsConsole({
  snapshots,
}: {
  snapshots: Snapshot[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [label, setLabel] = useState("");

  async function capture() {
    setBusy(true);
    try {
      const res = await fetch("/api/iso/soa/snapshots", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ label: label || null }),
      });
      if (res.ok) {
        setLabel("");
        router.refresh();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/soa/snapshots/${id}`, {
        method: "DELETE",
        headers: { ...csrfHeaders() },
      });
      if (res.ok) router.refresh();
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
        <Input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Snapshot label (optional, e.g. Pre-Stage 2 baseline)"
          className="w-72 max-w-full"
        />
        <Button size="sm" onClick={capture} disabled={busy}>
          <Camera className="mr-1 h-4 w-4" />
          {busy ? "Capturing…" : "Capture snapshot"}
        </Button>
      </div>

      {snapshots.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No snapshots yet. Capture the current Statement of Applicability to
          start a version history — useful right before a Stage 2 audit or a
          major scope change.
        </p>
      ) : (
        <TableCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Version</th>
                  <th className="px-4 py-3 font-semibold">At capture</th>
                  <th className="px-4 py-3 font-semibold">Completeness</th>
                  <th className="px-4 py-3 font-semibold">Implemented</th>
                  <th className="px-4 py-3 font-semibold">vs current</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {snapshots.map((s) => (
                  <tr
                    key={s.id}
                    className="hover:bg-surface-muted/60 align-top transition"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium">{s.label}</p>
                      <p className="text-muted-foreground text-xs">
                        {s.capturedAt}
                        {s.capturedBy ? ` · ${s.capturedBy}` : ""}
                      </p>
                      {s.note && (
                        <p className="text-muted-foreground mt-1 text-xs">
                          {s.note}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs">
                        {s.summary.justified}/{s.summary.applicable} justified
                      </p>
                      <p className="text-muted-foreground text-xs">
                        {s.summary.completenessPct}% complete ·{" "}
                        {s.summary.implementedPct}% implemented
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold tabular-nums">
                        {s.summary.completenessPct}%
                      </span>
                      <div className="mt-0.5">
                        <DeltaChip value={s.delta.completenessPct} unit="pp" />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold tabular-nums">
                        {s.summary.implementedPct}%
                      </span>
                      <div className="mt-0.5">
                        <DeltaChip value={s.delta.implementedPct} unit="pp" />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {s.identical ? (
                        <Badge variant="neutral">Matches current</Badge>
                      ) : (
                        <Badge variant="warning">
                          {s.changes} control{s.changes === 1 ? "" : "s"}{" "}
                          changed
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => remove(s.id)}
                        disabled={busy}
                        className="text-danger inline-flex items-center text-xs"
                        aria-label="Delete snapshot"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TableCard>
      )}
    </div>
  );
}
