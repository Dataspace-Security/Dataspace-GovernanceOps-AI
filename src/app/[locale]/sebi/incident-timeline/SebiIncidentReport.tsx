"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import toast from "react-hot-toast";
import { Button, Input, Card, StatusChip } from "@/components/ui";
import { certinDeadline, CERTIN_REPORT_HOURS } from "@/lib/sebi/incident";
import { csrfHeaders } from "@/lib/csrf";

const TYPES = [
  { value: "security_incident", label: "Security incident" },
  { value: "personal_data_breach", label: "Personal data breach" },
  { value: "availability", label: "Availability / outage" },
  { value: "other", label: "Other" },
];
const SEVERITIES = ["low", "medium", "high", "critical"] as const;

/**
 * Report a cyber incident in place under the SEBI workspace (no redirect to the
 * DPDP governance register). Opens the CERT-In 6-hour reporting clock.
 */
export function SebiIncidentReport() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [type, setType] = useState("security_incident");
  const [severity, setSeverity] = useState<string>("high");
  const [description, setDescription] = useState("");
  const [reported, setReported] = useState<{ deadline: string } | null>(null);

  async function submit() {
    if (!title.trim()) {
      toast.error("Give the incident a title");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/incident", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          title,
          type,
          severity: severity === "med" ? "medium" : severity,
          description: description || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed to log incident");
      const deadline = certinDeadline(new Date()).toLocaleString();
      setReported({ deadline });
      setTitle("");
      setDescription("");
      toast.success("Incident logged — CERT-In clock started");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to log incident");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">Report an incident</p>
        <StatusChip tone="risk">
          Report to CERT-In within {CERTIN_REPORT_HOURS}h
        </StatusChip>
      </div>

      {reported ? (
        <div className="mt-3 text-sm">
          <p className="text-success font-medium">
            ✓ Incident logged. CERT-In + Exchange report due by{" "}
            <strong>{reported.deadline}</strong>.
          </p>
          <Button
            variant="secondary"
            className="mt-3"
            onClick={() => setReported(null)}
          >
            Report another
          </Button>
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm font-medium">
            Title
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Suspicious access to trading system"
            />
          </label>
          <div className="flex flex-wrap gap-3">
            <label className="flex flex-col gap-1 text-sm font-medium">
              Type
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="border-border bg-card rounded-md border px-3 py-2 text-sm"
              >
                {TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Severity
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="border-border bg-card rounded-md border px-3 py-2 text-sm capitalize"
              >
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Description (optional)
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="border-border bg-card rounded-md border px-3 py-2 text-sm"
              placeholder="What happened, affected systems, current status…"
            />
          </label>
          <div>
            <Button onClick={submit} disabled={busy}>
              {busy ? "Logging…" : "Log incident"}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
