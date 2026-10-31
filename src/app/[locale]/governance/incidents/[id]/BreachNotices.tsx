"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Card, Button, StatusChip } from "@/components/ui";
import type { BreachNoticeRow } from "@/lib/governance/breach-queries";
import { csrfHeaders } from "@/lib/csrf";

const KIND_LABEL = {
  board: "Data Protection Board intimation",
  principal: "Affected-principal notice",
} as const;
const STATUS_TONE = {
  draft: "idle",
  approved: "risk",
  dispatched: "ok",
} as const;
const cls =
  "border-border focus:ring-primary/30 w-full rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

/**
 * Breach-notification artifacts for an incident (BRN, DPDP §8(6)): generate the
 * Board intimation + affected-principal notice, review/edit, then dispatch.
 */
export function BreachNotices({
  incidentId,
  notices,
}: {
  incidentId: string;
  notices: BreachNoticeRow[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function generate(kind: "board" | "principal") {
    setBusy(true);
    try {
      const res = await fetch("/api/governance/breach", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ incidentId, kind }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Notice generated");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          Breach notices · §8(6)
        </p>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => generate("board")}
          >
            Generate Board intimation
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => generate("principal")}
          >
            Generate principal notice
          </Button>
        </div>
      </div>

      {notices.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No breach notices yet. Generate the Board intimation and the
          affected-principal notice, review, then mark each dispatched.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {notices.map((n) => (
            <NoticeCard key={n.id} notice={n} />
          ))}
        </div>
      )}
    </Card>
  );
}

function NoticeCard({ notice: n }: { notice: BreachNoticeRow }) {
  const router = useRouter();
  const [subject, setSubject] = useState(n.subject);
  const [body, setBody] = useState(n.body);
  const [busy, setBusy] = useState(false);

  async function patch(payload: Record<string, unknown>, ok: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/governance/breach?id=${n.id}`, {
        method: "PATCH",
        headers: { ...csrfHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success(ok);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-border rounded-lg border p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{KIND_LABEL[n.kind]}</span>
        <StatusChip tone={STATUS_TONE[n.status]}>
          {n.status === "dispatched" && n.dispatchedAt
            ? `Dispatched ${n.dispatchedAt}`
            : n.status}
        </StatusChip>
      </div>
      <input
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        className={`${cls} mb-2 font-medium`}
      />
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={7}
        className={`${cls} font-mono text-xs`}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          disabled={busy}
          onClick={() => patch({ subject, body }, "Saved")}
        >
          Save
        </Button>
        {n.status === "draft" && (
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => patch({ status: "approved" }, "Approved")}
          >
            Approve
          </Button>
        )}
        {n.status !== "dispatched" && (
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => patch({ status: "dispatched" }, "Marked dispatched")}
          >
            Mark dispatched
          </Button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            if (!confirm("Delete this notice?")) return;
            setBusy(true);
            try {
              const res = await fetch(`/api/governance/breach?id=${n.id}`, {
                method: "DELETE",
                headers: { ...csrfHeaders() },
              });
              if (!res.ok) throw new Error("Failed");
              toast.success("Deleted");
              router.refresh();
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Failed");
            } finally {
              setBusy(false);
            }
          }}
          className="text-text-tertiary hover:text-danger ml-auto text-xs"
        >
          Delete
        </button>
      </div>
    </div>
  );
}
