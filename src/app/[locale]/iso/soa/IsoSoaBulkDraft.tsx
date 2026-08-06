"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Sparkles } from "lucide-react";
import { csrfHeaders } from "@/lib/csrf";

/** One-click: draft justifications for all applicable controls missing one. */
export function IsoSoaBulkDraft({ missingCount }: { missingCount: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function draftAll() {
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/iso/soa/ai-draft-all", {
        method: "POST",
        headers: csrfHeaders(),
        credentials: "include",
      });
      const b = await res.json().catch(() => null);
      if (res.ok) {
        const tail =
          b.remaining > 0 ? ` · ${b.remaining} left — run again` : "";
        setNote(
          `${b.drafted} drafted${b.ai ? " (AI)" : ""}${tail}. Review & edit each.`,
        );
        router.refresh();
      } else {
        setNote(b?.error ?? "Could not draft");
      }
    } finally {
      setBusy(false);
    }
  }

  if (missingCount === 0) return null;

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={draftAll}
        disabled={busy}
        className="rounded-btn border-border hover:bg-surface-muted text-primary inline-flex items-center gap-1.5 border px-3 py-2 text-sm font-semibold disabled:opacity-50"
      >
        <Sparkles className="h-4 w-4" />
        {busy ? "Drafting…" : `Draft ${missingCount} missing`}
      </button>
      {note && <span className="text-muted-foreground text-xs">{note}</span>}
    </div>
  );
}
