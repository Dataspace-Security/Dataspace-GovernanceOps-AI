"use client";

import { useState } from "react";
import { Button, Badge } from "@/components/ui";
import { FileText, Sparkles, Download } from "lucide-react";
import { csrfHeaders } from "@/lib/csrf";

type Section = { key: string; heading: string; body: string };

export function IsoMrMinutesButton({ reviewId }: { reviewId: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sections, setSections] = useState<Section[] | null>(null);
  const [ai, setAi] = useState(false);

  async function preview() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/iso/reviews/${reviewId}/minutes`, {
        method: "POST",
        credentials: "include",
        headers: csrfHeaders(),
      });
      const b = await res.json().catch(() => null);
      if (!res.ok) {
        setError(b?.error ?? "Could not generate the minutes.");
        return;
      }
      setSections(b.minutes?.sections ?? []);
      setAi(Boolean(b.ai));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="border-border mt-4 border-t pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <FileText className="text-muted-foreground h-4 w-4" />
        <span className="text-text-tertiary text-xs font-semibold tracking-wide uppercase">
          Minutes (9.3)
        </span>
        <div className="ml-auto flex items-center gap-2">
          <Button
            onClick={preview}
            disabled={loading}
            size="sm"
            variant="ghost"
          >
            <Sparkles className="mr-1 h-4 w-4" />
            {loading ? "Drafting…" : sections ? "Regenerate" : "Preview"}
          </Button>
          <a
            href={`/api/iso/reviews/${reviewId}/minutes`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button size="sm" variant="secondary">
              <Download className="mr-1 h-4 w-4" /> Minutes PDF
            </Button>
          </a>
        </div>
      </div>

      {error && <p className="text-danger mt-2 text-sm">{error}</p>}

      {sections && (
        <div className="mt-3">
          <Badge variant={ai ? "default" : "neutral"}>
            {ai
              ? "AI-refined — review before issuing"
              : "Assembled from review data"}
          </Badge>
          <div className="mt-2 flex flex-col gap-2">
            {sections.map((s) => (
              <div
                key={s.key}
                className="rounded-card border-border bg-surface-muted border p-2.5"
              >
                <p className="text-sm font-semibold">{s.heading}</p>
                <p className="text-muted-foreground mt-1 text-sm whitespace-pre-line">
                  {s.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
