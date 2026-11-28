"use client";

import { useState } from "react";
import { Button, Card, Badge } from "@/components/ui";
import { Sparkles, FileText, Download } from "lucide-react";
import { csrfHeaders } from "@/lib/csrf";

type Section = { key: string; heading: string; body: string };

export function IsoManualPanel() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sections, setSections] = useState<Section[] | null>(null);
  const [title, setTitle] = useState<string>("");
  const [ai, setAi] = useState(false);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/manual", {
        method: "POST",
        headers: csrfHeaders(),
        credentials: "include",
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not assemble the manual.");
        return;
      }
      const b = await res.json().catch(() => null);
      setSections(b?.doc?.sections ?? []);
      setTitle(b?.doc?.title ?? "");
      setAi(Boolean(b?.ai));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not assemble the manual.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <FileText className="h-5 w-5" /> ISMS Manual (clause 7.5)
          </h2>
          <p className="text-muted-foreground mt-1 max-w-2xl text-sm">
            The apex ISMS document — a single, audit-ready description of your
            management system assembled from your live scope, policies, risk
            method, SoA, objectives and documented information. Download the
            PDF, or preview an AI-refined draft before circulating it.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            onClick={generate}
            disabled={loading}
            size="sm"
            variant="ghost"
          >
            <Sparkles className="mr-1 h-4 w-4" />
            {loading ? "Assembling…" : sections ? "Regenerate" : "Preview"}
          </Button>
          <a href="/api/iso/manual" target="_blank" rel="noopener noreferrer">
            <Button size="sm">
              <Download className="mr-1 h-4 w-4" /> Download PDF
            </Button>
          </a>
        </div>
      </div>

      {error && <p className="text-danger mt-3 text-sm">{error}</p>}

      {sections && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={ai ? "default" : "neutral"}>
              {ai
                ? "AI-refined — review before issuing"
                : "Assembled from your ISMS data"}
            </Badge>
            {title && (
              <span className="text-muted-foreground text-xs">{title}</span>
            )}
          </div>
          <div className="mt-3 flex flex-col gap-3">
            {sections.map((s) => (
              <div
                key={s.key}
                className="rounded-card border-border bg-surface-muted border p-3"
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
    </Card>
  );
}
