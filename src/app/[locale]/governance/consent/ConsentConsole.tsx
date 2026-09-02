"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus, Copy, Share2, Code2, Check } from "lucide-react";
import { Card, Button, Input, StatusChip, Progress } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";
import type { ConsentOverview, PurposeOverview } from "@/lib/consent/queries";

export function ConsentConsole({
  overview,
  share,
  baseUrl,
}: {
  overview: ConsentOverview;
  share: { token: string | null; enabled: boolean };
  baseUrl: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [required, setRequired] = useState(false);
  const [enabled, setEnabled] = useState(share.enabled);
  const [token, setToken] = useState(share.token);

  const link = token ? `${baseUrl}/en/consent/${token}` : null;

  async function createPurpose(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/consent-purpose", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ name, required }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      toast.success("Purpose added");
      setName("");
      setRequired(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(id: string, active: boolean) {
    setBusy(true);
    try {
      const res = await fetch("/api/consent-purpose", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ id, active }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function toggleShare() {
    setBusy(true);
    try {
      const res = await fetch("/api/consent-share", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ enabled: !enabled }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setEnabled(data.enabled);
      setToken(data.token);
      toast.success(
        data.enabled ? "Consent page enabled" : "Consent page disabled",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 flex flex-col gap-4">
      {/* Public consent link */}
      <Card className="flex flex-wrap items-center gap-3">
        <p className="flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase">
          <Share2 className="h-3.5 w-3.5" /> Public consent page
        </p>
        <button
          type="button"
          onClick={toggleShare}
          disabled={busy}
          className={
            enabled
              ? "border-border rounded-full border px-3 py-1 text-xs font-semibold"
              : "bg-primary text-primary-foreground rounded-full px-3 py-1 text-xs font-semibold"
          }
        >
          {enabled ? "Disable" : "Enable"}
        </button>
        {enabled && link && (
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(link);
              toast.success("Link copied");
            }}
            className="text-primary inline-flex items-center gap-1 text-xs font-semibold"
          >
            <Copy className="h-3.5 w-3.5" /> Copy link
          </button>
        )}
        <span className="text-muted-foreground ml-auto text-sm">
          {overview.requiredGaps} required-consent gap
          {overview.requiredGaps === 1 ? "" : "s"}
        </span>
      </Card>

      <EmbedCodeSection
        embedUrl={link}
        title="Consent"
        notReadyMessage="Enable the public consent page above to generate your embed code."
      />

      {/* Add purpose */}
      <Card>
        <form
          onSubmit={createPurpose}
          className="flex flex-wrap items-center gap-2"
        >
          <Input
            placeholder="New consent purpose (e.g. Marketing emails)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="min-w-[16rem] flex-1"
          />
          <label className="flex items-center gap-1.5 text-sm">
            <input
              type="checkbox"
              checked={required}
              onChange={(e) => setRequired(e.target.checked)}
            />
            Required
          </label>
          <Button type="submit" disabled={busy || !name}>
            <Plus className="h-4 w-4" /> Add
          </Button>
        </form>
      </Card>

      {/* Purposes + stats */}
      <Card>
        <div className="flex items-center justify-between">
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            Purposes
          </p>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- CSV download */}
          <a
            href="/api/consent-export"
            className="border-border hover:bg-surface-muted inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
          >
            Export ledger CSV
          </a>
        </div>
        {overview.purposes.length === 0 ? (
          <p className="text-muted-foreground mt-3 text-sm">
            No purposes yet — add one above.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {overview.purposes.map((p) => (
              <div
                key={p.id}
                className="border-border/60 border-t py-2.5 first:border-0 first:pt-0"
              >
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-medium">{p.name}</span>{" "}
                    <span className="text-text-tertiary text-[11px]">
                      notice v{p.noticeVersion}
                    </span>
                    {p.required && (
                      <StatusChip tone="risk">Required</StatusChip>
                    )}
                    {!p.active && <StatusChip tone="idle">Inactive</StatusChip>}
                    {p.reconsentDue > 0 && (
                      <StatusChip tone="bad">
                        {p.reconsentDue} re-consent due
                      </StatusChip>
                    )}
                  </div>
                  <div className="w-32">
                    <Progress value={p.rate} />
                  </div>
                  <span className="text-muted-foreground w-28 text-right text-xs tabular-nums">
                    {p.granted} granted · {p.withdrawn} withdrawn
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleActive(p.id, !p.active)}
                    disabled={busy}
                    className="text-primary text-xs font-semibold"
                  >
                    {p.active ? "Deactivate" : "Activate"}
                  </button>
                </div>
                <NoticeEditor purpose={p} />
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Recent ledger */}
      {overview.recent.length > 0 && (
        <Card>
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            Recent consent activity
          </p>
          <ul className="mt-3 divide-y divide-[var(--border)]">
            {overview.recent.map((r) => (
              <li
                key={r.id}
                className="flex items-center gap-3 py-2 text-sm first:pt-0"
              >
                <span className="min-w-0 flex-1 truncate">{r.subjectRef}</span>
                <span className="text-muted-foreground max-w-[12rem] min-w-0 truncate">
                  {r.purpose}
                </span>
                <StatusChip tone={r.granted ? "ok" : "bad"}>
                  {r.granted ? "Granted" : "Withdrawn"}
                </StatusChip>
                <span className="text-text-tertiary text-xs tabular-nums">
                  {r.createdAt}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

/** Per-purpose notice editor: edit the itemised notice body or publish a new
 *  version (which makes prior grants re-consent-due). Admin only. */
function NoticeEditor({ purpose }: { purpose: PurposeOverview }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState(purpose.noticeBody ?? "");
  const [busy, setBusy] = useState(false);

  async function patch(payload: object, msg: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/consent-purpose", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ id: purpose.id, ...payload }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      toast.success(msg);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-primary mt-1 text-[11px] font-semibold"
      >
        Edit notice
      </button>
    );
  }

  return (
    <div className="mt-2 flex flex-col gap-2">
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={3}
        placeholder="Itemised notice shown to data principals…"
        className="border-border bg-card rounded-md border p-2 text-xs"
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => patch({ noticeBody: body }, "Notice saved")}
          disabled={busy}
          className="border-border rounded-full border px-2.5 py-1 text-[11px] font-semibold"
        >
          Save notice
        </button>
        <button
          type="button"
          onClick={() =>
            patch(
              { noticeBody: body, publish: true },
              `Published notice v${purpose.noticeVersion + 1}`,
            )
          }
          disabled={busy}
          className="bg-primary text-primary-foreground rounded-full px-2.5 py-1 text-[11px] font-semibold"
        >
          Publish new version
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-muted-foreground px-2.5 py-1 text-[11px] font-semibold"
        >
          Close
        </button>
      </div>
    </div>
  );
}

function EmbedCodeSection({
  embedUrl,
  title,
  notReadyMessage,
}: {
  embedUrl: string | null;
  title: string;
  notReadyMessage?: string;
}) {
  const [copied, setCopied] = useState(false);

  if (!embedUrl) {
    if (!notReadyMessage) return null;
    return (
      <div className="border-border mt-3 rounded-md border border-dashed p-3 text-xs text-muted-foreground">
        <Code2 className="text-text-tertiary mr-1.5 inline h-3.5 w-3.5" />
        {notReadyMessage}
      </div>
    );
  }

  const iframeCode = `<iframe
  src="${embedUrl}"
  title="${title}"
  width="100%"
  height="600"
  frameborder="0"
  style="border: 1px solid #e5e7eb; border-radius: 8px;"
></iframe>`;

  async function copyToClipboard(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Embed code copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  }

  return (
    <div className="border-border rounded-md border p-3">
      <p className="text-text-secondary mb-2 flex items-center gap-1.5 text-xs font-semibold">
        <Code2 className="h-3.5 w-3.5" />
        {title} — embed on your website
      </p>
      <pre className="border-border bg-muted/50 max-h-48 overflow-x-auto rounded border p-2 text-[11px] leading-relaxed">
        {iframeCode}
      </pre>
      <button
        type="button"
        onClick={() => copyToClipboard(iframeCode)}
        className="bg-primary text-primary-foreground mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5" /> Copied
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" /> Copy embed code
          </>
        )}
      </button>
    </div>
  );
}
