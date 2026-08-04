"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { AlertTriangle, Plus } from "lucide-react";
import { Card, Button, Input, StatusChip } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { IncidentListItem } from "@/lib/incident/queries";
import { csrfHeaders } from "@/lib/csrf";

const CLOCK_TONE = {
  on_track: "ok",
  due_soon: "risk",
  overdue: "bad",
  done: "idle",
} as const;
const CLOCK_LABEL = {
  on_track: "On track",
  due_soon: "Due soon",
  overdue: "Overdue",
  done: "Notified",
} as const;
const SEV_TONE: Record<string, "ok" | "risk" | "bad" | "idle"> = {
  low: "idle",
  medium: "risk",
  high: "bad",
  critical: "bad",
};

const TYPES = [
  ["personal_data_breach", "Personal data breach"],
  ["security_incident", "Security incident"],
  ["availability", "Availability"],
  ["other", "Other"],
] as const;

export function IncidentConsole({
  incidents,
}: {
  incidents: IncidentListItem[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    title: "",
    type: "personal_data_breach",
    severity: "high",
    description: "",
  });

  async function report(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/incident", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Incident logged");
      setOpen(false);
      setForm({
        title: "",
        type: "personal_data_breach",
        severity: "high",
        description: "",
      });
      router.refresh();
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
          {incidents.length} incident{incidents.length === 1 ? "" : "s"}
        </p>
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- CSV download */}
          <a
            href="/api/incident-export"
            className="border-border hover:bg-surface-muted inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold"
          >
            Export CSV
          </a>
          <Button onClick={() => setOpen((v) => !v)}>
            <Plus className="h-4 w-4" /> Report incident
          </Button>
        </div>
      </div>

      {open && (
        <Card>
          <form onSubmit={report} className="flex flex-col gap-3">
            <Input
              placeholder="Short title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
            <div className="flex flex-wrap gap-3">
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                aria-label="Incident type"
                className="border-border bg-card h-10 rounded-md border px-3 text-sm"
              >
                {TYPES.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
              <select
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
                aria-label="Severity"
                className="border-border bg-card h-10 rounded-md border px-3 text-sm"
              >
                {["low", "medium", "high", "critical"].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              placeholder="What happened?"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              rows={3}
              className="border-border bg-card rounded-md border p-2 text-sm"
            />
            <Button type="submit" disabled={busy || !form.title}>
              {busy ? "Logging…" : "Log incident"}
            </Button>
          </form>
        </Card>
      )}

      {incidents.length === 0 ? (
        <Card className="text-center">
          <p className="text-muted-foreground text-sm">No incidents logged.</p>
        </Card>
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-border text-text-tertiary border-b text-left text-xs">
                <th className="px-4 py-3 font-semibold">Incident</th>
                <th className="px-4 py-3 font-semibold">Severity</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Board clock</th>
                <th className="px-4 py-3 font-semibold">Deadline</th>
              </tr>
            </thead>
            <tbody>
              {incidents.map((i) => (
                <tr key={i.id} className="border-border/60 border-b">
                  <td className="px-4 py-3">
                    <Link
                      href={`/governance/incidents/${i.id}`}
                      className="inline-flex items-center gap-1.5 font-medium hover:underline"
                    >
                      {i.clock === "overdue" && (
                        <AlertTriangle className="text-danger h-3.5 w-3.5" />
                      )}
                      {i.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <StatusChip tone={SEV_TONE[i.severity] ?? "idle"}>
                      {i.severity}
                    </StatusChip>
                  </td>
                  <td className="px-4 py-3 capitalize">{i.status}</td>
                  <td className="px-4 py-3">
                    <StatusChip tone={CLOCK_TONE[i.clock]}>
                      {CLOCK_LABEL[i.clock]}
                    </StatusChip>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{i.deadline}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
