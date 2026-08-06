"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus, ShieldAlert } from "lucide-react";
import { Card, Button, Input, StatusChip } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { DpiaListItem } from "@/lib/dpia/queries";
import { csrfHeaders } from "@/lib/csrf";

const BAND_TONE: Record<string, "ok" | "risk" | "bad" | "idle"> = {
  low: "ok",
  medium: "risk",
  high: "bad",
  severe: "bad",
};
const STATUS_TONE: Record<string, "ok" | "risk" | "bad" | "idle"> = {
  draft: "idle",
  in_review: "risk",
  approved: "ok",
  rejected: "bad",
};

export function DpiaConsole({ dpias }: { dpias: DpiaListItem[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: "", processingDesc: "" });

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/dpia", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("DPIA created");
      setOpen(false);
      setForm({ title: "", processingDesc: "" });
      router.push(`/governance/dpia/${data.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">
          {dpias.length} assessment{dpias.length === 1 ? "" : "s"}
        </p>
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- CSV download */}
          <a
            href="/api/dpia-export"
            className="border-border hover:bg-surface-muted inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold"
          >
            Export CSV
          </a>
          <Button onClick={() => setOpen((v) => !v)}>
            <Plus className="h-4 w-4" /> New DPIA
          </Button>
        </div>
      </div>

      {open && (
        <Card>
          <form onSubmit={create} className="flex flex-col gap-3">
            <Input
              placeholder="Title (e.g. Marketing analytics pipeline)"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
            <textarea
              placeholder="What processing does this DPIA cover?"
              value={form.processingDesc}
              onChange={(e) =>
                setForm({ ...form, processingDesc: e.target.value })
              }
              rows={3}
              className="border-border bg-card rounded-md border p-2 text-sm"
            />
            <Button type="submit" disabled={busy || !form.title}>
              {busy ? "Creating…" : "Create DPIA"}
            </Button>
          </form>
        </Card>
      )}

      {dpias.length === 0 ? (
        <Card className="text-center">
          <p className="text-muted-foreground text-sm">No DPIAs yet.</p>
        </Card>
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-border text-text-tertiary border-b text-left text-xs">
                <th className="px-4 py-3 font-semibold">Assessment</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Residual risk</th>
                <th className="px-4 py-3 font-semibold">Open risks</th>
                <th className="px-4 py-3 font-semibold">Updated</th>
              </tr>
            </thead>
            <tbody>
              {dpias.map((d) => (
                <tr key={d.id} className="border-border/60 border-b">
                  <td className="px-4 py-3">
                    <Link
                      href={`/governance/dpia/${d.id}`}
                      className="inline-flex items-center gap-1.5 font-medium hover:underline"
                    >
                      {(d.residualBand === "high" ||
                        d.residualBand === "severe") && (
                        <ShieldAlert className="text-danger h-3.5 w-3.5" />
                      )}
                      {d.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <StatusChip tone={STATUS_TONE[d.status] ?? "idle"}>
                      {d.status.replace("_", " ")}
                    </StatusChip>
                  </td>
                  <td className="px-4 py-3">
                    <StatusChip tone={BAND_TONE[d.residualBand]}>
                      {d.residualBand}
                    </StatusChip>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{d.openRisks}</td>
                  <td className="px-4 py-3 tabular-nums">{d.updatedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
