"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plug, RefreshCw, Upload, KeyRound } from "lucide-react";
import { Card, Button, StatusChip } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";

type CredField = {
  key: string;
  label: string;
  secret: boolean;
  placeholder: string;
  value: string;
  isSet: boolean;
};

type Row = {
  key: string;
  label: string;
  tier: 1 | 2 | 3;
  kind: "evidence" | "ticketing" | "manual";
  oauth: boolean;
  oauthConfigured: boolean;
  credFields: CredField[];
  connected: boolean;
  lastSyncedAt: string | null;
  lastRun: { status: string; itemsCreated: number } | null;
};

export function IntegrationsPanel({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [csv, setCsv] = useState("");
  const [configuring, setConfiguring] = useState<string | null>(null);
  const [credForm, setCredForm] = useState<Record<string, string>>({});
  const [lastResult, setLastResult] = useState<Record<string, number>>({});

  function openConfig(r: Row) {
    if (configuring === r.key) {
      setConfiguring(null);
      return;
    }
    const initial: Record<string, string> = {};
    for (const f of r.credFields) initial[f.key] = f.secret ? "" : f.value;
    setCredForm(initial);
    setConfiguring(r.key);
  }

  async function saveCreds(provider: string) {
    setBusy(`creds:${provider}`);
    try {
      const res = await fetch("/api/integrations/credentials", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ provider, values: credForm }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Credentials saved");
      setConfiguring(null);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  async function call(action: string, provider: string, extra?: object) {
    setBusy(`${action}:${provider}`);
    try {
      const res = await fetch("/api/integrations", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ action, provider, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      if (action === "sync" || action === "import") {
        const n = data.itemsCreated ?? 0;
        const dropped = data.dropped ?? 0;
        const isTicketing =
          rows.find((x) => x.key === provider)?.kind === "ticketing";
        if (n > 0) {
          toast.success(
            `Imported ${n} evidence item(s)` +
              (dropped > 0
                ? ` · ${dropped} row(s) had no matching control`
                : ""),
          );
        } else if (isTicketing) {
          // Ticketing connectors don't pull evidence yet — a 0 result is
          // expected, not a failure.
          toast("Connected — ticketing sync isn't available yet.", {
            icon: "ℹ️",
          });
        } else {
          // A successful run that created nothing is usually one of: no active
          // assessment to attach to, or everything is already collected (dedup).
          toast(
            "No new evidence — already up to date or no active assessment.",
            {
              icon: "ℹ️",
            },
          );
        }
        setLastResult((s) => ({ ...s, [provider]: n }));
        if (action === "import") setCsv(""); // clear so the result is obvious
      } else if (action === "connect") {
        toast.success("Connected (mock mode)");
      } else {
        toast.success("Disconnected");
      }
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  const tiers = [1, 2, 3] as const;

  return (
    <div className="mt-8 flex flex-col gap-6">
      {tiers.map((tier) => (
        <div key={tier}>
          <p className="text-muted-foreground mb-2 text-xs font-bold tracking-wide uppercase">
            Tier {tier}
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {rows
              .filter((r) => r.tier === tier)
              .map((r) => (
                <Card key={r.key} className="flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold">{r.label}</h3>
                      <p className="text-text-tertiary text-[11px] capitalize">
                        {r.kind}
                        {r.oauth ? " · OAuth" : " · no auth"}
                        {r.oauthConfigured ? " · live" : " · mock"}
                      </p>
                    </div>
                    <StatusChip tone={r.connected ? "ok" : "idle"}>
                      {r.connected ? "Connected" : "Not connected"}
                    </StatusChip>
                  </div>

                  {r.connected && (
                    <p className="text-muted-foreground mt-2 text-xs">
                      {r.lastSyncedAt
                        ? `Last sync ${r.lastSyncedAt}`
                        : "Never synced"}
                      {r.lastRun ? ` · ${r.lastRun.itemsCreated} item(s)` : ""}
                    </p>
                  )}

                  {r.kind === "ticketing" && (
                    <p className="text-text-tertiary mt-1 text-[11px]">
                      Two-way ticketing — task sync arrives in a later release;
                      this connector does not pull evidence yet.
                    </p>
                  )}

                  {r.kind === "manual" && r.connected && (
                    <>
                      <textarea
                        value={csv}
                        onChange={(e) => setCsv(e.target.value)}
                        placeholder="label,category&#10;Pen-test report,security"
                        rows={3}
                        className="border-border bg-card mt-3 rounded-md border p-2 text-xs"
                      />
                      <p className="text-text-tertiary mt-1 text-[11px]">
                        One row per evidence item: <code>label,category</code>.
                      </p>
                      {lastResult[r.key] !== undefined && (
                        <p
                          className={`mt-1 text-xs font-semibold ${
                            lastResult[r.key] > 0
                              ? "text-success"
                              : "text-muted-foreground"
                          }`}
                        >
                          {lastResult[r.key] > 0
                            ? `✓ Imported ${lastResult[r.key]} item(s) into your latest assessment.`
                            : "No new items — already imported, or no active assessment yet."}
                        </p>
                      )}
                    </>
                  )}

                  {/* Per-org credential configuration */}
                  {r.credFields.length > 0 && (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => openConfig(r)}
                        className="text-primary inline-flex items-center gap-1.5 text-xs font-semibold"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        {configuring === r.key
                          ? "Hide credentials"
                          : "Configure credentials"}
                        {r.credFields.some((f) => f.isSet) && (
                          <span className="text-success">· set</span>
                        )}
                      </button>
                      {configuring === r.key && (
                        <div className="border-border mt-2 flex flex-col gap-2 rounded-md border p-2.5">
                          {r.credFields.map((f) => (
                            <label
                              key={f.key}
                              className="text-[11px] font-medium"
                            >
                              {f.label}
                              {f.secret && f.isSet
                                ? " (leave blank to keep)"
                                : ""}
                              <input
                                type={f.secret ? "password" : "text"}
                                value={credForm[f.key] ?? ""}
                                placeholder={
                                  f.secret && f.isSet
                                    ? "••••••••"
                                    : f.placeholder
                                }
                                onChange={(e) =>
                                  setCredForm((s) => ({
                                    ...s,
                                    [f.key]: e.target.value,
                                  }))
                                }
                                className="border-border bg-card mt-0.5 w-full rounded-md border px-2 py-1 text-xs font-normal"
                              />
                            </label>
                          ))}
                          <Button
                            size="sm"
                            onClick={() => saveCreds(r.key)}
                            disabled={busy !== null}
                          >
                            Save credentials
                          </Button>
                          <p className="text-text-tertiary text-[10px]">
                            Stored encrypted. Your credentials override the
                            platform default for this organisation.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="mt-auto flex flex-wrap gap-2 pt-4">
                    {!r.connected ? (
                      r.oauthConfigured ? (
                        <a
                          href={`/api/integrations/oauth/start?provider=${r.key}`}
                          className="bg-primary text-primary-foreground rounded-btn inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold"
                        >
                          <Plug className="h-4 w-4" /> Connect (OAuth)
                        </a>
                      ) : (
                        <Button
                          onClick={() => call("connect", r.key)}
                          disabled={busy !== null}
                        >
                          <Plug className="h-4 w-4" /> Connect
                        </Button>
                      )
                    ) : (
                      <>
                        {r.kind === "manual" ? (
                          <Button
                            onClick={() => call("import", r.key, { csv })}
                            disabled={busy !== null || !csv.trim()}
                          >
                            <Upload className="h-4 w-4" /> Import
                          </Button>
                        ) : (
                          <Button
                            onClick={() => call("sync", r.key)}
                            disabled={busy !== null}
                          >
                            <RefreshCw className="h-4 w-4" /> Sync now
                          </Button>
                        )}
                        <Button
                          variant="secondary"
                          onClick={() => call("disconnect", r.key)}
                          disabled={busy !== null}
                        >
                          Disconnect
                        </Button>
                      </>
                    )}
                  </div>
                </Card>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
