"use client";

import { useState } from "react";
import { Link2, Copy, Check, RefreshCw, Trash2, Plus } from "lucide-react";
import { shareStatusLabel } from "@/lib/compliance/audit-pack-share";
import { csrfHeaders } from "@/lib/csrf";

export type ShareRow = {
  id: string;
  label: string;
  token: string;
  enabled: boolean;
  framework: string | null;
  expiresAt: string | null;
  lastAccessedAt: string | null;
};

const FRAMEWORKS = [
  { key: "", label: "All frameworks" },
  { key: "dpdp", label: "DPDP" },
] as const;

const TONE: Record<string, string> = {
  active: "bg-success/12 text-success",
  expired: "bg-warning/12 text-warning",
  disabled: "bg-surface-muted text-muted-foreground",
};

/**
 * Admin manager for public Audit Pack share links (Sprint 35): create named,
 * framework-scoped, expiring links and copy/regenerate/revoke each. The shown
 * link points at the branded landing page, not the raw PDF route.
 */
export function AuditPackShareManager({
  initialShares,
  baseUrl,
}: {
  initialShares: ShareRow[];
  baseUrl: string;
}) {
  const [shares, setShares] = useState<ShareRow[]>(initialShares);
  const [label, setLabel] = useState("");
  const [framework, setFramework] = useState("");
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const landing = (token: string) => `${baseUrl}/audit-pack/${token}`;

  async function create() {
    setBusy(true);
    try {
      const res = await fetch("/api/audit-pack-share", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          label: label.trim() || "Audit pack",
          framework: framework || null,
        }),
      });
      if (res.ok) {
        const { share } = await res.json();
        setShares((s) => [share, ...s]);
        setLabel("");
        setFramework("");
      }
    } finally {
      setBusy(false);
    }
  }

  async function patch(id: string, action: "enable" | "disable" | "rotate") {
    setBusy(true);
    try {
      const res = await fetch("/api/audit-pack-share", {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ id, action }),
      });
      if (res.ok) {
        const { share } = await res.json();
        setShares((s) => s.map((x) => (x.id === id ? share : x)));
      }
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/audit-pack-share?id=${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: csrfHeaders(),
      });
      if (res.ok) setShares((s) => s.filter((x) => x.id !== id));
    } finally {
      setBusy(false);
    }
  }

  async function copy(id: string, token: string) {
    await navigator.clipboard.writeText(landing(token));
    setCopiedId(id);
    setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1500);
  }

  const field = "rounded-btn border-border bg-card h-9 border px-2.5 text-sm";

  return (
    <div className="border-border bg-card rounded-card mt-3 border p-4">
      <div className="flex items-center gap-2">
        <span className="bg-accent text-primary grid h-8 w-8 place-items-center rounded-lg">
          <Link2 className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold">Public audit-pack links</p>
          <p className="text-muted-foreground text-xs">
            No-login, expiring links for auditors. Activity trail is omitted.
          </p>
        </div>
      </div>

      {/* Create form */}
      <div className="mt-4 flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-text-tertiary text-[11px] font-semibold tracking-wide uppercase">
            Label
          </span>
          <input
            aria-label="Share label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. DPB review"
            className={`${field} w-44`}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-text-tertiary text-[11px] font-semibold tracking-wide uppercase">
            Framework
          </span>
          <select
            aria-label="Share framework"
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
        <button
          type="button"
          onClick={create}
          disabled={busy}
          className="rounded-btn bg-primary text-primary-foreground hover:bg-primary-hover inline-flex h-9 items-center gap-1.5 px-4 text-sm font-semibold disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create link
        </button>
      </div>

      {/* Shares list */}
      {shares.length === 0 ? (
        <p className="text-muted-foreground mt-4 text-sm">
          No public links yet.
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {shares.map((s) => {
            const status = shareStatusLabel({
              enabled: s.enabled,
              expiresAt: s.expiresAt ? new Date(s.expiresAt) : null,
            });
            return (
              <li
                key={s.id}
                className="border-border rounded-btn flex flex-wrap items-center gap-2 border p-2.5"
              >
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${TONE[status]}`}
                >
                  {status}
                </span>
                <span className="text-sm font-semibold">{s.label}</span>
                <span className="text-muted-foreground text-xs">
                  {FRAMEWORKS.find((f) => f.key === (s.framework ?? ""))
                    ?.label ?? s.framework}
                  {s.expiresAt
                    ? ` · expires ${new Date(s.expiresAt).toISOString().slice(0, 10)}`
                    : " · no expiry"}
                </span>
                <div className="ml-auto flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => copy(s.id, s.token)}
                    aria-label="Copy link"
                    className="rounded-btn border-border hover:bg-surface-muted inline-flex h-8 items-center gap-1.5 border px-2.5 text-xs font-semibold"
                  >
                    {copiedId === s.id ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {copiedId === s.id ? "Copied" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={() => patch(s.id, "rotate")}
                    disabled={busy}
                    aria-label="Regenerate link"
                    className="rounded-btn border-border hover:bg-surface-muted inline-flex h-8 items-center gap-1.5 border px-2.5 text-xs font-semibold disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Regenerate
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      patch(s.id, s.enabled ? "disable" : "enable")
                    }
                    disabled={busy}
                    className="rounded-btn border-border hover:bg-surface-muted inline-flex h-8 items-center px-2.5 text-xs font-semibold disabled:opacity-50"
                  >
                    {s.enabled ? "Disable" : "Enable"}
                  </button>
                  <button
                    type="button"
                    onClick={() => revoke(s.id)}
                    disabled={busy}
                    aria-label="Revoke link"
                    className="rounded-btn text-danger hover:bg-danger/10 inline-flex h-8 items-center gap-1.5 px-2.5 text-xs font-semibold disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Revoke
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
