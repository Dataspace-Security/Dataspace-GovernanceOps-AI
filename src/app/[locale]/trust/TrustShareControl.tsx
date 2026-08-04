"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Share2, Copy } from "lucide-react";
import { Card, Button } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";

const ALL_SECTIONS = [
  ["status", "Compliance status"],
  ["certifications", "Certifications"],
  ["policies", "Policies"],
  ["board", "Board report"],
] as const;

export function TrustShareControl({
  initial,
  baseUrl,
}: {
  initial: { token: string | null; enabled: boolean; sections: string[] };
  baseUrl: string;
}) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [sections, setSections] = useState<string[]>(
    initial.sections.length ? initial.sections : ["status"],
  );
  const [token, setToken] = useState<string | null>(initial.token);
  const [busy, setBusy] = useState(false);

  const link = token ? `${baseUrl}/en/share/${token}` : null;

  async function save(nextEnabled: boolean, nextSections: string[]) {
    setBusy(true);
    try {
      const res = await fetch("/api/trust-share", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ enabled: nextEnabled, sections: nextSections }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setToken(data.token);
      setEnabled(data.enabled);
      setSections(data.sections);
      toast.success(nextEnabled ? "Public share enabled" : "Share disabled");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  function toggleSection(key: string) {
    const next = sections.includes(key)
      ? sections.filter((s) => s !== key)
      : [...sections, key];
    setSections(next);
    if (enabled) save(true, next);
  }

  return (
    <Card className="mt-3">
      <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase">
        <Share2 className="h-3.5 w-3.5" /> Public share
      </p>
      <p className="text-muted-foreground mt-2 text-sm">
        Publish a read-only Trust Center page anyone can view — pick what to
        expose.
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {ALL_SECTIONS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => toggleSection(key)}
            disabled={busy}
            className={
              sections.includes(key)
                ? "bg-primary text-primary-foreground rounded-full px-3 py-1 text-xs font-semibold"
                : "border-border text-muted-foreground rounded-full border px-3 py-1 text-xs font-semibold"
            }
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button
          onClick={() => save(!enabled, sections)}
          disabled={busy}
          variant={enabled ? "secondary" : "primary"}
        >
          {enabled ? "Disable public share" : "Enable public share"}
        </Button>
        {enabled && link && (
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(link);
              toast.success("Link copied");
            }}
            className="border-border hover:bg-surface-muted inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm font-semibold"
          >
            <Copy className="h-4 w-4" /> Copy link
          </button>
        )}
      </div>
    </Card>
  );
}
