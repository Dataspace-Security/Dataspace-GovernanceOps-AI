"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Card, Button } from "@/components/ui";

const TEMPLATES = [
  ["", "Insert a response template…"],
  [
    "ack",
    "We have received your request and will respond within the statutory timeline.",
  ],
  [
    "resolved",
    "Your request has been actioned. Please find the details attached / below.",
  ],
  [
    "id_needed",
    "To proceed, please verify your identity by replying with the requested details.",
  ],
] as const;

const ACTIONS = [
  ["acknowledge", "Acknowledge", "secondary"],
  ["start", "Start work", "secondary"],
  ["resolve", "Resolve", "primary"],
  ["reject", "Reject", "secondary"],
  ["escalate", "Escalate", "secondary"],
] as const;

export function DprWorkflow({
  id,
  status,
  type,
  dpbEscalated,
}: {
  id: string;
  status: string;
  type: string;
  dpbEscalated: boolean;
}) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function aiDraft() {
    setBusy(true);
    try {
      const res = await fetch(`/api/dpr-manage/${id}/ai-draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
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

  async function act(action: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/dpr-manage/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note: note || undefined }),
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
        Workflow · {status.replace("_", " ")}
      </p>

      <select
        onChange={(e) => e.target.value && setNote(e.target.value)}
        value=""
        className="border-border bg-card h-9 rounded-md border px-2 text-sm"
      >
        {TEMPLATES.map(([v, label]) => (
          <option key={label} value={v}>
            {label}
          </option>
        ))}
      </select>

      <button
        type="button"
        onClick={aiDraft}
        disabled={busy}
        className="border-border w-fit rounded-full border px-2.5 py-1 text-xs font-semibold"
      >
        ✨ AI draft response
      </button>

      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={4}
        placeholder="Add a note (recorded on the timeline)…"
        className="border-border bg-card rounded-md border p-2 text-sm"
      />

      <Button
        onClick={() => act("note")}
        disabled={busy || !note}
        variant="secondary"
      >
        Add note
      </Button>

      <div className="border-border flex flex-col gap-2 border-t pt-3">
        {ACTIONS.map(([action, label, variant]) => (
          <Button
            key={action}
            onClick={() => act(action)}
            disabled={busy}
            variant={variant}
          >
            {label}
          </Button>
        ))}
        {/* S46-3: §13 — record escalation of an exhausted grievance to the DPB.
            The note above is stored as the Board reference. */}
        {type === "grievance" && !dpbEscalated && (
          <Button
            onClick={() => act("escalate_dpb")}
            disabled={busy}
            variant="secondary"
          >
            Record DPB escalation
          </Button>
        )}
      </div>
    </Card>
  );
}
