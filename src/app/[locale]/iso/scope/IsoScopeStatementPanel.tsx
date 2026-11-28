"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Card, Badge } from "@/components/ui";
import { Sparkles, Save, Check, RotateCcw } from "lucide-react";
import { csrfHeaders } from "@/lib/csrf";

type Statement = {
  content: string;
  status: string;
  source: string;
  approvedByName: string | null;
  approvedAt: string | null;
} | null;

export function IsoScopeStatementPanel({
  statement,
}: {
  statement: Statement;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [content, setContent] = useState(statement?.content ?? "");
  const [generated, setGenerated] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);

  const saved = statement?.content ?? "";
  const dirty = content.trim() !== saved.trim();
  const approved = statement?.status === "approved";

  async function generate() {
    setBusy(true);
    setAiNote(null);
    try {
      const res = await fetch("/api/iso/scope-statement", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ action: "generate" }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setAiNote(b?.error ?? "Could not generate scope statement.");
        return;
      }
      const b = await res.json().catch(() => null);
      if (b?.content) {
        setContent(b.content);
        setGenerated(true);
        setAiNote(b.ai ? "Drafted by AI" : "Drafted from your ISMS data");
      }
    } catch (e) {
      setAiNote(e instanceof Error ? e.message : "Could not generate scope statement.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!content.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/iso/scope-statement", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          content,
          source: generated ? "generated" : "edited",
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setAiNote(b?.error ?? "Could not save scope statement.");
        return;
      }
      setGenerated(false);
      router.refresh();
    } catch (e) {
      setAiNote(e instanceof Error ? e.message : "Could not save scope statement.");
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(status: "approved" | "draft") {
    setBusy(true);
    try {
      const res = await fetch("/api/iso/scope-statement", {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ status }),
      });
      if (res.ok) router.refresh();
    } catch {
      console.error("Scope status update failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="mt-6 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold">
            Scope statement{" "}
            {statement ? (
              approved ? (
                <Badge variant="success">Approved</Badge>
              ) : (
                <Badge variant="warning">Draft</Badge>
              )
            ) : (
              <Badge variant="neutral">Not created</Badge>
            )}
          </p>
          <p className="text-muted-foreground text-sm">
            The documented clause-4.3 scope statement — generated from your
            scope, interested parties, legal requirements and assets.
            {statement?.approvedByName && approved
              ? ` Approved by ${statement.approvedByName}${statement.approvedAt ? ` on ${statement.approvedAt}` : ""}.`
              : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {aiNote && (
            <span className="text-text-tertiary text-xs">{aiNote}</span>
          )}
          <Button
            size="sm"
            variant="secondary"
            onClick={generate}
            disabled={busy}
          >
            <Sparkles className="mr-1 h-4 w-4" />
            {busy ? "Working…" : statement ? "Regenerate" : "Generate"}
          </Button>
        </div>
      </div>

      <textarea
        value={content}
        onChange={(e) => {
          setContent(e.target.value);
          setGenerated(false);
        }}
        rows={12}
        placeholder="Generate a draft, or write your ISMS scope statement here…"
        className="border-border bg-card rounded-btn w-full border px-3 py-2 font-mono text-xs leading-relaxed"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs">
          {dirty ? "Unsaved changes." : statement ? "Saved." : "Not saved yet."}
        </p>
        <div className="flex items-center gap-2">
          {statement &&
            (approved ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setStatus("draft")}
                disabled={busy}
              >
                <RotateCcw className="mr-1 h-4 w-4" /> Reopen
              </Button>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setStatus("approved")}
                disabled={busy || dirty}
              >
                <Check className="mr-1 h-4 w-4" /> Approve
              </Button>
            ))}
          <Button size="sm" onClick={save} disabled={busy || !dirty}>
            <Save className="mr-1 h-4 w-4" /> Save
          </Button>
        </div>
      </div>
      <p className="text-text-tertiary text-xs">
        AI drafts are grounded in your data and must be reviewed before
        approval.
      </p>
    </Card>
  );
}
