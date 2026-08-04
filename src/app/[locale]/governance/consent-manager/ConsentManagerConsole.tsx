"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Webhook, ShieldCheck, ShieldAlert } from "lucide-react";
import { Card, Button, StatusChip } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";
import type { ConsentManagerSummary } from "@/lib/governance/consent-manager-queries";

const cls =
  "border-border focus:ring-primary/30 w-full rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

export function ConsentManagerConsole({
  summary,
}: {
  summary: ConsentManagerSummary;
}) {
  return (
    <div className="mt-6 flex flex-col gap-4">
      <ConfigCard summary={summary} />
      <EventsCard summary={summary} />
    </div>
  );
}

function ConfigCard({ summary }: { summary: ConsentManagerSummary }) {
  const router = useRouter();
  const config = summary.config;
  const [provider, setProvider] = useState(config?.provider ?? "");
  const [endpointUrl, setEndpointUrl] = useState(config?.endpointUrl ?? "");
  const [secret, setSecret] = useState("");
  const [enabled, setEnabled] = useState(config?.enabled ?? false);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const res = await fetch("/api/governance/consent-manager", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          provider,
          endpointUrl,
          enabled,
          // Only send a secret when the admin typed one.
          ...(secret.trim() ? { secret } : {}),
        }),
      });
      if (!res.ok) throw new Error("Failed");
      setSecret("");
      toast.success("Saved");
      router.refresh();
    } catch {
      toast.error("Failed");
    } finally {
      setBusy(false);
    }
  }

  async function clearSecret() {
    if (!confirm("Clear the stored secret and disable the integration?"))
      return;
    setBusy(true);
    try {
      const res = await fetch("/api/governance/consent-manager", {
        method: "DELETE",
        credentials: "include",
        headers: csrfHeaders(),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Secret cleared");
      router.refresh();
    } catch {
      toast.error("Failed");
    } finally {
      setBusy(false);
    }
  }

  const webhookUrl =
    config?.webhookToken && typeof window !== "undefined"
      ? `${window.location.origin}/api/consent-manager/${config.webhookToken}`
      : null;

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Webhook className="text-primary h-4 w-4" />
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            Connection
          </p>
        </div>
        <StatusChip tone={config?.enabled && config.hasSecret ? "ok" : "idle"}>
          {config?.enabled && config.hasSecret ? "Active" : "Not active"}
        </StatusChip>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="text-sm font-medium">Provider</label>
          <input
            placeholder="e.g. registered Consent Manager name"
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            className={cls}
          />
        </div>
        <div>
          <label className="text-sm font-medium">Endpoint URL</label>
          <input
            placeholder="https://…"
            value={endpointUrl}
            onChange={(e) => setEndpointUrl(e.target.value)}
            className={cls}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="text-sm font-medium">
            Shared secret (HMAC){" "}
            {config?.hasSecret && (
              <span className="text-text-tertiary text-xs">
                · stored — leave blank to keep
              </span>
            )}
          </label>
          <input
            type="password"
            placeholder={
              config?.hasSecret ? "••••••••" : "Paste the shared secret"
            }
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            className={cls}
          />
          <p className="text-text-tertiary mt-1 text-xs">
            Used to verify webhook signatures. Encrypted at rest; never
            displayed.
          </p>
        </div>
      </div>

      <label className="mt-3 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
        />
        Enable inbound webhook
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={busy} onClick={save}>
          Save connection
        </Button>
        {config?.hasSecret && (
          <Button variant="secondary" disabled={busy} onClick={clearSecret}>
            Clear secret
          </Button>
        )}
      </div>

      {webhookUrl && (
        <div className="border-border mt-4 rounded-md border border-dashed p-3">
          <p className="text-text-tertiary mb-1 text-xs font-medium">
            Webhook URL (configure this in your Consent Manager)
          </p>
          <code className="text-primary text-xs break-all">{webhookUrl}</code>
          <p className="text-text-tertiary mt-2 text-xs">
            POST a JSON body with <code>action</code>, <code>subjectRef</code>{" "}
            and <code>purposeRef</code>, signed with HMAC-SHA256 in the{" "}
            <code>x-cm-signature</code> header.
          </p>
        </div>
      )}
    </Card>
  );
}

function EventsCard({ summary }: { summary: ConsentManagerSummary }) {
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          Received events
        </p>
        <div className="flex gap-2 text-xs">
          <StatusChip tone="ok">{summary.tally.verified} verified</StatusChip>
          <StatusChip tone="idle">{summary.tally.total} total</StatusChip>
        </div>
      </div>
      {summary.events.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No events received yet. Verified withdrawals will appear here and in
          your consent ledger.
        </p>
      ) : (
        <div className="border-border overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-surface text-text-tertiary text-left text-xs">
              <tr>
                <th className="px-3 py-2 font-medium">When</th>
                <th className="px-3 py-2 font-medium">Action</th>
                <th className="px-3 py-2 font-medium">Subject</th>
                <th className="px-3 py-2 font-medium">Signature</th>
              </tr>
            </thead>
            <tbody>
              {summary.events.map((e) => (
                <tr key={e.id} className="border-border border-t">
                  <td className="text-text-tertiary px-3 py-2 text-xs">
                    {e.createdAt}
                  </td>
                  <td className="px-3 py-2">{e.action}</td>
                  <td className="text-muted-foreground px-3 py-2 text-xs">
                    {e.subjectRef ?? "—"}
                  </td>
                  <td className="px-3 py-2">
                    {e.verified ? (
                      <span className="text-success inline-flex items-center gap-1 text-xs">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        verified
                      </span>
                    ) : (
                      <span className="text-danger inline-flex items-center gap-1 text-xs">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        rejected
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
