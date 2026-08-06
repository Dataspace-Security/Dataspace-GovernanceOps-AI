"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Check, Clock, X, RotateCcw } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { csrfHeaders } from "@/lib/csrf";

type Control = { code: string; title: string; inOrgScope: boolean };
export type RegUpdateVM = {
  id: string;
  title: string;
  summary: string;
  source: string;
  status: string;
  frameworkKey: string;
  frameworkName: string;
  publishedAt: string;
  impactedControls: Control[];
  ackState: "acknowledge" | "snooze" | "dismiss" | null;
  snoozedUntil: string | null;
};

const SOURCE_LABEL: Record<string, string> = {
  dpdp: "DPDP / MeitY",
  rbi: "RBI",
  sebi: "SEBI",
  certin: "CERT-In",
  iso: "ISO/IEC",
  pci: "PCI SSC",
};

const STATUS_VARIANT = {
  new: "warning",
  reviewed: "neutral",
  actioned: "success",
} as const;

const SNOOZE_OPTIONS = [
  { label: "1 day", days: 1 },
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
];

export function RegWatchFeed({
  initialUpdates,
  initialHidden,
}: {
  initialUpdates: RegUpdateVM[];
  initialHidden: RegUpdateVM[];
}) {
  const router = useRouter();
  const [updates, setUpdates] = useState(initialUpdates);
  const [hidden, setHidden] = useState(initialHidden);
  const [busy, setBusy] = useState<string | null>(null);
  const [showHidden, setShowHidden] = useState(false);

  async function act(
    u: RegUpdateVM,
    action: "acknowledge" | "snooze" | "dismiss",
    days?: number,
  ) {
    setBusy(u.id);
    const snoozedUntil =
      action === "snooze" && days
        ? new Date(Date.now() + days * 86_400_000).toISOString()
        : undefined;

    // Optimistic move between lists.
    const prevUpdates = updates;
    const prevHidden = hidden;
    const next: RegUpdateVM = {
      ...u,
      ackState: action,
      snoozedUntil: snoozedUntil ? snoozedUntil.slice(0, 10) : null,
    };
    if (action === "acknowledge") {
      // stays visible (just re-badged); restore from hidden if needed
      setUpdates((list) =>
        list.some((x) => x.id === u.id)
          ? list.map((x) => (x.id === u.id ? next : x))
          : [next, ...list],
      );
      setHidden((list) => list.filter((x) => x.id !== u.id));
    } else {
      // snooze/dismiss → hide
      setUpdates((list) => list.filter((x) => x.id !== u.id));
      setHidden((list) => [next, ...list.filter((x) => x.id !== u.id)]);
    }

    try {
      const res = await fetch(
        `/api/governance/regulatory/${u.id}/acknowledge`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json", ...csrfHeaders() },
          body: JSON.stringify({ action, snoozedUntil }),
        },
      );
      if (!res.ok) throw new Error();
      toast.success(
        action === "acknowledge"
          ? "Acknowledged"
          : action === "dismiss"
            ? "Dismissed"
            : `Snoozed for ${days} day${days === 1 ? "" : "s"}`,
      );
      router.refresh();
    } catch {
      // revert
      setUpdates(prevUpdates);
      setHidden(prevHidden);
      toast.error("Could not update — please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-6 space-y-4">
      {updates.length === 0 ? (
        <Card className="text-center">
          <p className="text-muted-foreground">
            Nothing to action right now. Updates you snooze or dismiss move
            below.
          </p>
        </Card>
      ) : (
        updates.map((u) => (
          <UpdateCard key={u.id} u={u} busy={busy === u.id} onAct={act} />
        ))
      )}

      {hidden.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowHidden((v) => !v)}
            className="text-muted-foreground hover:text-foreground text-sm font-semibold"
          >
            {showHidden ? "Hide" : "Show"} snoozed & dismissed ({hidden.length})
          </button>
          {showHidden && (
            <div className="mt-3 space-y-3">
              {hidden.map((u) => (
                <UpdateCard
                  key={u.id}
                  u={u}
                  busy={busy === u.id}
                  onAct={act}
                  hidden
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function UpdateCard({
  u,
  busy,
  onAct,
  hidden = false,
}: {
  u: RegUpdateVM;
  busy: boolean;
  onAct: (
    u: RegUpdateVM,
    action: "acknowledge" | "snooze" | "dismiss",
    days?: number,
  ) => void;
  hidden?: boolean;
}) {
  const [snoozeOpen, setSnoozeOpen] = useState(false);
  const inScope = u.impactedControls.filter((c) => c.inOrgScope);

  return (
    <Card className={hidden ? "opacity-75" : undefined}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="neutral">{SOURCE_LABEL[u.source] ?? u.source}</Badge>
        <Badge variant="neutral">{u.frameworkKey}</Badge>
        <Badge
          variant={
            STATUS_VARIANT[u.status as keyof typeof STATUS_VARIANT] ?? "neutral"
          }
        >
          {u.status}
        </Badge>
        {u.ackState === "acknowledge" && (
          <Badge variant="success">acknowledged</Badge>
        )}
        {u.ackState === "snooze" && (
          <Badge variant="warning">
            snoozed{u.snoozedUntil ? ` · until ${u.snoozedUntil}` : ""}
          </Badge>
        )}
        {u.ackState === "dismiss" && <Badge variant="neutral">dismissed</Badge>}
        <span className="text-muted-foreground ml-auto text-xs">
          {u.publishedAt}
        </span>
      </div>
      <h2 className="mt-2 font-bold">{u.title}</h2>
      <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
        {u.summary}
      </p>
      <div className="border-border mt-3 border-t pt-3">
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          Impacted controls ({u.impactedControls.length}
          {inScope.length < u.impactedControls.length
            ? ` · ${inScope.length} in your scope`
            : ""}
          )
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {u.impactedControls.map((c) => (
            <span
              key={c.code}
              title={c.title}
              className={
                c.inOrgScope
                  ? "border-primary/40 bg-primary/5 text-foreground rounded-full border px-2.5 py-1 text-xs font-medium"
                  : "border-border text-muted-foreground rounded-full border px-2.5 py-1 text-xs"
              }
            >
              {c.code}
            </span>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {hidden ? (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => onAct(u, "acknowledge")}
          >
            <RotateCcw className="h-4 w-4" /> Restore
          </Button>
        ) : (
          <>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => onAct(u, "acknowledge")}
            >
              <Check className="h-4 w-4" /> Acknowledge
            </Button>
            <div className="relative">
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => setSnoozeOpen((v) => !v)}
              >
                <Clock className="h-4 w-4" /> Snooze
              </Button>
              {snoozeOpen && (
                <div className="border-border bg-card shadow-card absolute z-10 mt-1 flex gap-1 rounded-lg border p-1">
                  {SNOOZE_OPTIONS.map((o) => (
                    <button
                      key={o.days}
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setSnoozeOpen(false);
                        onAct(u, "snooze", o.days);
                      }}
                      className="hover:bg-surface-muted rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap"
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                if (confirm("Dismiss this update for your organisation?")) {
                  onAct(u, "dismiss");
                }
              }}
            >
              <X className="h-4 w-4" /> Dismiss
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
