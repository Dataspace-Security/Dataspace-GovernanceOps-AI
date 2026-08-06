"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { CalendarClock, Send } from "lucide-react";
import { nextRunLabel } from "@/lib/compliance/audit-pack-schedule";
import { csrfHeaders } from "@/lib/csrf";

type ScheduleState = {
  enabled: boolean;
  cadence: string;
  framework: string | null;
  recipients: string[];
  lastRunAt: string | null;
};

const FRAMEWORKS = [
  { key: "", label: "All frameworks" },
  { key: "dpdp", label: "DPDP" },
] as const;

/**
 * Admin card to schedule emailed Audit Packs (Sprint 38): cadence, recipients,
 * framework, enable + a "Send now" action. When email isn't configured the
 * send is dev-logged server-side (env-ready).
 */
export function AuditPackScheduleCard({
  initial,
  emailConfigured,
}: {
  initial: ScheduleState;
  emailConfigured: boolean;
}) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [cadence, setCadence] = useState(initial.cadence);
  const [framework, setFramework] = useState(initial.framework ?? "");
  const [recipients, setRecipients] = useState(initial.recipients.join(", "));
  const [lastRunAt, setLastRunAt] = useState(initial.lastRunAt);
  const [busy, setBusy] = useState(false);

  const parsedRecipients = () =>
    recipients
      .split(",")
      .map((r) => r.trim())
      .filter(Boolean);

  async function save() {
    setBusy(true);
    try {
      const res = await fetch("/api/audit-pack-schedule", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          enabled,
          cadence,
          framework: framework || null,
          recipients: parsedRecipients(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Schedule saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function sendNow() {
    setBusy(true);
    try {
      const res = await fetch("/api/audit-pack-schedule/send", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ recipients: parsedRecipients() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setLastRunAt(new Date().toISOString());
      toast.success(
        data.dev
          ? `Logged to server (email not configured) · ${data.sent} recipient(s)`
          : `Sent to ${data.sent} recipient(s)`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const label = nextRunLabel(
    {
      enabled,
      cadence,
      recipients: parsedRecipients(),
      lastRunAt: lastRunAt ? new Date(lastRunAt) : null,
    },
    new Date(),
  );
  const field = "rounded-btn border-border bg-card h-9 border px-2.5 text-sm";

  return (
    <div className="border-border bg-card rounded-card mt-3 border p-4">
      <div className="flex items-center gap-2">
        <span className="bg-accent text-primary grid h-8 w-8 place-items-center rounded-lg">
          <CalendarClock className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold">Scheduled email delivery</p>
          <p className="text-muted-foreground text-xs">
            Email the pack to your DPO/board on a cadence. {label}.
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-text-tertiary text-[11px] font-semibold tracking-wide uppercase">
            Cadence
          </span>
          <select
            aria-label="Cadence"
            value={cadence}
            onChange={(e) => setCadence(e.target.value)}
            className={field}
          >
            <option value="monthly">Monthly</option>
            <option value="weekly">Weekly</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-text-tertiary text-[11px] font-semibold tracking-wide uppercase">
            Framework
          </span>
          <select
            aria-label="Schedule framework"
            value={framework}
            onChange={(e) => setFramework(e.target.value)}
            className={field}
          >
            {FRAMEWORKS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-56 flex-1 flex-col gap-1">
          <span className="text-text-tertiary text-[11px] font-semibold tracking-wide uppercase">
            Recipients (comma-separated)
          </span>
          <input
            aria-label="Recipients"
            value={recipients}
            onChange={(e) => setRecipients(e.target.value)}
            placeholder="dpo@acme.test, board@acme.test"
            className={field}
          />
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          Enabled
        </label>
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="rounded-btn bg-primary text-primary-foreground hover:bg-primary-hover inline-flex h-9 items-center px-4 text-sm font-semibold disabled:opacity-50"
        >
          Save schedule
        </button>
        <button
          type="button"
          onClick={sendNow}
          disabled={busy || parsedRecipients().length === 0}
          className="rounded-btn border-border hover:bg-surface-muted inline-flex h-9 items-center gap-1.5 border px-4 text-sm font-semibold disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          Send now
        </button>
        {!emailConfigured && (
          <span className="text-muted-foreground text-xs">
            Email not configured — sends are dev-logged.
          </span>
        )}
      </div>
    </div>
  );
}
