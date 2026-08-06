"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Check, X, Lock } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { csrfHeaders } from "@/lib/csrf";

type Step = {
  order: number;
  approverRole: string | null;
  decision: string | null;
};
type Req = {
  id: string;
  kind: string;
  targetType: string;
  targetId: string;
  status: string;
  currentStep: number;
  createdAt: string;
  steps: Step[];
};

const STATUS_VARIANT = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
} as const;

export function ApprovalsQueue({ requests }: { requests: Req[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  async function decide(id: string, decision: "approved" | "rejected") {
    setBusy(id);
    try {
      const res = await fetch(`/api/approvals/${id}/decide`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ decision }),
      });
      if (!res.ok) throw new Error();
      const d = await res.json();
      toast.success(
        d.status === "approved"
          ? "Approved & locked"
          : d.status === "rejected"
            ? "Rejected"
            : "Step approved — advanced",
      );
      router.refresh();
    } catch {
      toast.error("Could not record decision.");
    } finally {
      setBusy(null);
    }
  }

  if (requests.length === 0) {
    return (
      <Card className="mt-8 text-center">
        <p className="text-muted-foreground">
          No approval requests yet. Submit an assessment or policy for approval.
        </p>
      </Card>
    );
  }

  const columns: { status: string; label: string }[] = [
    { status: "pending", label: "Pending" },
    { status: "approved", label: "Approved" },
    { status: "rejected", label: "Rejected" },
  ];

  return (
    <div className="mt-8 grid gap-5 md:grid-cols-3">
      {columns.map((col) => {
        const items = requests.filter((r) => r.status === col.status);
        return (
          <div key={col.status}>
            <div className="mb-3 flex items-center gap-2">
              <h2 className="text-sm font-bold tracking-wide uppercase">
                {col.label}
              </h2>
              <span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs font-semibold">
                {items.length}
              </span>
            </div>
            <div className="space-y-3">
              {items.length === 0 ? (
                <p className="text-muted-foreground rounded-card border-border border border-dashed px-3 py-6 text-center text-xs">
                  None
                </p>
              ) : (
                items.map((r) => (
                  <RequestCard
                    key={r.id}
                    r={r}
                    busy={busy === r.id}
                    onDecide={decide}
                  />
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function RequestCard({
  r,
  busy,
  onDecide,
}: {
  r: Req;
  busy: boolean;
  onDecide: (id: string, decision: "approved" | "rejected") => void;
}) {
  return (
    <Card>
      <div className="flex items-center gap-2">
        <Badge variant="neutral">{r.kind.replace("_", " ")}</Badge>
        <Badge
          variant={STATUS_VARIANT[r.status as keyof typeof STATUS_VARIANT]}
        >
          {r.status}
        </Badge>
        {r.status === "approved" && (
          <Lock className="text-success ml-auto h-4 w-4" aria-label="locked" />
        )}
      </div>
      <p className="text-muted-foreground mt-1 text-xs">
        {r.targetType} · {r.createdAt}
      </p>

      {/* Chain */}
      <ol className="mt-3 flex flex-wrap items-center gap-1.5 text-sm">
        {r.steps.map((s, i) => (
          <li key={s.order} className="flex items-center gap-1.5">
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                s.decision === "approved"
                  ? "border-success bg-success/12 text-success"
                  : s.decision === "rejected"
                    ? "border-danger bg-danger/12 text-danger"
                    : r.currentStep === s.order && r.status === "pending"
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-muted-foreground",
              )}
            >
              {s.approverRole}
            </span>
            {i < r.steps.length - 1 && (
              <span className="text-muted-foreground">→</span>
            )}
          </li>
        ))}
      </ol>

      {r.status === "pending" && (
        <div className="mt-4 flex gap-2">
          <Button
            size="sm"
            disabled={busy}
            onClick={() => onDecide(r.id, "approved")}
          >
            <Check className="h-4 w-4" /> Approve
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={busy}
            onClick={() => onDecide(r.id, "rejected")}
          >
            <X className="h-4 w-4" /> Reject
          </Button>
        </div>
      )}
    </Card>
  );
}
