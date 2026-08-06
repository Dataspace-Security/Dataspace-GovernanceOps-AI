"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Card, Button } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";

export function IncidentWorkflow({
  id,
  boardNotified,
  principalsNotified,
}: {
  id: string;
  title: string;
  boardNotified: boolean;
  principalsNotified: boolean;
}) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function aiDraft(audience: "board" | "principals") {
    setBusy(true);
    try {
      const res = await fetch(`/api/incident/${id}/ai-draft`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ audience }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setNote(data.text);
      toast.success(data.ai ? "AI draft ready" : "Template inserted");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function act(action: string, useNote = note) {
    setBusy(true);
    try {
      const res = await fetch(`/api/incident/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ action, note: useNote || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Updated");
      setNote("");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-3 lg:sticky lg:top-[4.5rem]">
      <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
        Workflow
      </p>

      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={4}
        placeholder="Note (recorded on the timeline)…"
        className="border-border bg-card rounded-md border p-2 text-sm"
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => aiDraft("board")}
          disabled={busy}
          className="border-border rounded-full border px-2.5 py-1 text-xs font-semibold"
        >
          ✨ AI draft: DPB notice
        </button>
        <button
          type="button"
          onClick={() => aiDraft("principals")}
          disabled={busy}
          className="border-border rounded-full border px-2.5 py-1 text-xs font-semibold"
        >
          ✨ AI draft: principal notice
        </button>
      </div>

      <Button
        onClick={() => act("note")}
        disabled={busy || !note}
        variant="secondary"
      >
        Add note
      </Button>

      <div className="border-border flex flex-col gap-2 border-t pt-3">
        <Button
          onClick={() => act("confirm")}
          disabled={busy}
          variant="secondary"
        >
          Confirm breach
        </Button>
        <Button
          onClick={() => act("contain")}
          disabled={busy}
          variant="secondary"
        >
          Mark contained
        </Button>
        <Button onClick={() => act("notify_board")} disabled={busy}>
          {boardNotified ? "Re-record Board notice" : "Notify Board (72h)"}
        </Button>
        <Button
          onClick={() => act("notify_principals")}
          disabled={busy}
          variant="secondary"
        >
          {principalsNotified
            ? "Re-record principal notice"
            : "Notify principals"}
        </Button>
        <Button
          onClick={() => act("review")}
          disabled={busy}
          variant="secondary"
        >
          Save review (root cause)
        </Button>
        <Button
          onClick={() => act("close")}
          disabled={busy}
          variant="secondary"
        >
          Close incident
        </Button>
      </div>
    </Card>
  );
}
