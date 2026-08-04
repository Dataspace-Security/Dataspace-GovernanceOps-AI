"use client";

import { useState } from "react";
import { Button, Card, Badge } from "@/components/ui";
import { Sparkles, Copy, Check } from "lucide-react";
import { csrfHeaders } from "@/lib/csrf";

type Section = {
  key: string;
  label: string;
  narrative: string;
  metrics: string[];
};

export function IsoMrPackDraft() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sections, setSections] = useState<Section[] | null>(null);
  const [ai, setAi] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/management-review/ai-draft", {
        method: "POST",
        credentials: "include",
        headers: csrfHeaders(),
      });
      const b = await res.json().catch(() => null);
      if (!res.ok) {
        setError(b?.error ?? "Could not generate the pack.");
        return;
      }
      setSections(b.sections ?? []);
      setAi(Boolean(b.ai));
    } finally {
      setLoading(false);
    }
  }

  async function copy(s: Section) {
    const text = `${s.label}\n${s.narrative}${s.metrics.length ? `\n(${s.metrics.join(" · ")})` : ""}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(s.key);
      setTimeout(() => setCopied((k) => (k === s.key ? null : k)), 1500);
    } catch {
      // clipboard unavailable — no-op
    }
  }

  return (
    <Card className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Sparkles className="h-5 w-5" /> 9.3 input pack
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Draft the nine clause-9.3 management-review inputs from your live
            ISMS metrics. Review and edit before recording the meeting.
          </p>
        </div>
        <Button onClick={generate} disabled={loading} size="sm">
          <Sparkles className="mr-1 h-4 w-4" />
          {loading ? "Drafting…" : sections ? "Regenerate" : "Draft inputs"}
        </Button>
      </div>

      {error && <p className="text-danger mt-3 text-sm">{error}</p>}

      {sections && (
        <div className="mt-4">
          <Badge variant={ai ? "default" : "neutral"}>
            {ai ? "AI-drafted — review & edit" : "Generated from your metrics"}
          </Badge>
          <div className="mt-3 flex flex-col gap-3">
            {sections.map((s) => (
              <div
                key={s.key}
                className="rounded-card border-border bg-surface-muted border p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm font-semibold">{s.label}</p>
                  <button
                    type="button"
                    onClick={() => copy(s)}
                    className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs"
                    aria-label={`Copy ${s.label}`}
                  >
                    {copied === s.key ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-1 text-sm">{s.narrative}</p>
                {s.metrics.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {s.metrics.map((m) => (
                      <span
                        key={m}
                        className="border-border bg-card text-muted-foreground rounded-full border px-2 py-0.5 text-xs tabular-nums"
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
