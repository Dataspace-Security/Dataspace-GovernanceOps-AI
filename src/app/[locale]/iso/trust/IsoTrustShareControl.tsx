"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Card, Badge } from "@/components/ui";
import { Globe, Copy, Check, ExternalLink } from "lucide-react";
import { csrfHeaders } from "@/lib/csrf";

export function IsoTrustShareControl({
  enabled,
  token,
  badgeLabel,
  readiness,
}: {
  enabled: boolean;
  token: string | null;
  badgeLabel: string;
  readiness: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  // The public page is locale-less and lives outside the workspace.
  const link = token
    ? typeof window !== "undefined"
      ? `${window.location.origin}/iso-trust/${token}`
      : `/iso-trust/${token}`
    : null;

  async function setEnabled(next: boolean) {
    setBusy(true);
    try {
      const res = await fetch("/api/iso/trust-share", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ enabled: next }),
      });
      if (res.ok) router.refresh();
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="bg-primary/10 text-primary grid h-10 w-10 place-items-center rounded-xl">
            <Globe className="h-5 w-5" />
          </span>
          <div>
            <p className="font-semibold">
              Public Trust Center{" "}
              {enabled ? (
                <Badge variant="success">Live</Badge>
              ) : (
                <Badge variant="neutral">Off</Badge>
              )}
            </p>
            <p className="text-muted-foreground text-sm">
              Current badge: <span className="font-medium">{badgeLabel}</span> ·{" "}
              {readiness}% readiness
            </p>
          </div>
        </div>
        <Button
          size="sm"
          variant={enabled ? "secondary" : "primary"}
          onClick={() => setEnabled(!enabled)}
          disabled={busy}
        >
          {busy ? "Saving…" : enabled ? "Disable" : "Enable public page"}
        </Button>
      </div>

      {enabled && link && (
        <div className="border-border bg-surface-muted/40 rounded-card flex flex-wrap items-center gap-2 border p-3">
          <code className="min-w-0 flex-1 truncate text-xs">{link}</code>
          <Button size="sm" variant="secondary" onClick={copy} disabled={busy}>
            {copied ? (
              <>
                <Check className="mr-1 h-4 w-4" /> Copied
              </>
            ) : (
              <>
                <Copy className="mr-1 h-4 w-4" /> Copy link
              </>
            )}
          </Button>
          <a href={link} target="_blank" rel="noreferrer">
            <Button size="sm" variant="secondary">
              <ExternalLink className="mr-1 h-4 w-4" /> Preview
            </Button>
          </a>
        </div>
      )}

      <p className="text-muted-foreground text-xs">
        The public page shows only your certification status, readiness and
        high-level control/policy counts. No evidence, risks or documents are
        ever exposed. Disable at any time — the link stops working immediately.
      </p>
    </Card>
  );
}
