"use client";

import { useEffect, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge } from "@/components/ui";
import { MR_INPUTS } from "@/lib/iso/review";
import { csrfHeaders } from "@/lib/csrf";
import { IsoMrMinutesButton } from "./IsoMrMinutesButton";
import { Plus, Trash2, X, Check, ChevronRight } from "lucide-react";

type Item = {
  id: string;
  kind: string;
  text: string;
  ownerRole: string | null;
  status: string;
};
type Review = {
  id: string;
  heldOn: string;
  attendees: string;
  inputs: Record<string, boolean>;
  inputsCoveredPct: number;
  items: Item[];
};

export function IsoReviewConsole({ reviews }: { reviews: Review[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [heldOn, setHeldOn] = useState("");
  const [attendees, setAttendees] = useState("");
  const [inputs, setInputs] = useState<Record<string, boolean>>({});
  const [decisions, setDecisions] = useState("");
  const [actions, setActions] = useState("");

  // The review whose details drawer is open (re-derived after refresh).
  const selected = reviews.find((r) => r.id === selectedId) ?? null;

  // Close whichever drawer is open on Escape.
  useEffect(() => {
    if (!open && !selectedId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, selectedId]);

  const lines = (s: string) =>
    s
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean);

  async function create() {
    if (!heldOn || !attendees.trim()) {
      setError("Date and attendees are required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/reviews", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          heldOn,
          attendees,
          inputs,
          decisions: lines(decisions),
          actions: lines(actions).map((text) => ({ text })),
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not record the review.");
        return;
      }
      setHeldOn("");
      setAttendees("");
      setInputs({});
      setDecisions("");
      setActions("");
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function setItemStatus(id: string, status: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/review-items/${id}`, {
        method: "PATCH",
        headers: { ...csrfHeaders(), "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) router.refresh();
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  }

  async function removeReview(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/reviews/${id}`, {
        method: "DELETE",
        headers: { ...csrfHeaders() },
      });
      if (res.ok) {
        setSelectedId(null);
        router.refresh();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <Button
          size="sm"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          <Plus className="mr-1 h-4 w-4" /> New review
        </Button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="New management review"
            className="bg-card border-border shadow-lift absolute inset-y-0 right-0 flex w-full max-w-lg flex-col border-l"
          >
            <div className="border-border flex items-center justify-between gap-3 border-b px-5 py-3.5">
              <div>
                <p className="font-semibold">New management review</p>
                <p className="text-text-tertiary text-xs">
                  Clause 9.3 — record inputs, decisions &amp; actions
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="text-muted-foreground hover:text-foreground hover:bg-surface-muted rounded-btn p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium">
                  Held on
                  <input
                    type="date"
                    value={heldOn}
                    onChange={(e) => setHeldOn(e.target.value)}
                    className="border-border bg-card rounded-btn mt-1 block w-full border px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-sm font-medium">
                  Attendees
                  <Input
                    value={attendees}
                    onChange={(e) => setAttendees(e.target.value)}
                    placeholder="CEO, CISO, DPO…"
                    className="mt-1"
                  />
                </label>
              </div>

              <fieldset className="mt-4">
                <legend className="text-sm font-medium">
                  Inputs reviewed (clause 9.3)
                </legend>
                <div className="mt-2 grid gap-2">
                  {MR_INPUTS.map((i) => (
                    <label
                      key={i.key}
                      className="flex items-start gap-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={!!inputs[i.key]}
                        onChange={(e) =>
                          setInputs((s) => ({
                            ...s,
                            [i.key]: e.target.checked,
                          }))
                        }
                        className="mt-0.5"
                      />
                      {i.label}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="mt-4 flex flex-col gap-3">
                <label className="text-sm font-medium">
                  Decisions (one per line)
                  <textarea
                    value={decisions}
                    onChange={(e) => setDecisions(e.target.value)}
                    rows={3}
                    className="border-border bg-card rounded-card mt-1 w-full border px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-sm font-medium">
                  Actions (one per line)
                  <textarea
                    value={actions}
                    onChange={(e) => setActions(e.target.value)}
                    rows={3}
                    className="border-border bg-card rounded-card mt-1 w-full border px-3 py-2 text-sm"
                  />
                </label>
              </div>
              {error && <p className="text-danger mt-3 text-sm">{error}</p>}
            </div>

            <div className="border-border flex items-center justify-end gap-2 border-t px-5 py-3">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setOpen(false)}
                disabled={busy}
              >
                Cancel
              </Button>
              <Button size="sm" onClick={create} disabled={busy}>
                {busy ? "Saving…" : "Record review"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {reviews.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No management reviews recorded yet.
        </p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {reviews.map((r) => {
            const decisionCount = r.items.filter(
              (i) => i.kind === "decision",
            ).length;
            const actionCount = r.items.filter(
              (i) => i.kind === "action",
            ).length;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedId(r.id)}
                className="rounded-card border-border bg-card hover:bg-surface-muted/60 flex w-full items-center gap-3 border p-4 text-left transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-semibold">{r.heldOn}</span>
                    <span className="text-muted-foreground truncate text-sm">
                      {r.attendees}
                    </span>
                  </div>
                  <p className="text-text-tertiary mt-1 text-xs">
                    {decisionCount} decision{decisionCount === 1 ? "" : "s"} ·{" "}
                    {actionCount} action{actionCount === 1 ? "" : "s"}
                  </p>
                </div>
                <Badge
                  variant={
                    r.inputsCoveredPct >= 100
                      ? "success"
                      : r.inputsCoveredPct >= 50
                        ? "warning"
                        : "neutral"
                  }
                >
                  {r.inputsCoveredPct}% inputs covered
                </Badge>
                <ChevronRight className="text-text-tertiary h-4 w-4 shrink-0" />
              </button>
            );
          })}
        </div>
      )}

      {/* Review details drawer */}
      {selected && (
        <div className="fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setSelectedId(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Management review held on ${selected.heldOn}`}
            className="bg-card border-border shadow-lift absolute inset-y-0 right-0 flex w-full max-w-lg flex-col border-l"
          >
            <div className="border-border flex items-start justify-between gap-3 border-b px-5 py-3.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{selected.heldOn}</p>
                  <Badge
                    variant={
                      selected.inputsCoveredPct >= 100
                        ? "success"
                        : selected.inputsCoveredPct >= 50
                          ? "warning"
                          : "neutral"
                    }
                  >
                    {selected.inputsCoveredPct}% inputs covered
                  </Badge>
                </div>
                <p className="text-text-tertiary mt-0.5 truncate text-xs">
                  {selected.attendees}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close"
                className="text-muted-foreground hover:text-foreground hover:bg-surface-muted rounded-btn p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              <p className="text-text-tertiary text-xs font-semibold tracking-wide uppercase">
                Inputs reviewed (clause 9.3)
              </p>
              <ul className="mt-2 flex flex-col gap-1.5">
                {MR_INPUTS.map((i) => {
                  const covered = !!selected.inputs[i.key];
                  return (
                    <li key={i.key} className="flex items-start gap-2 text-sm">
                      {covered ? (
                        <Check className="text-success mt-0.5 h-4 w-4 shrink-0" />
                      ) : (
                        <span
                          aria-hidden
                          className="border-border mt-1 h-3 w-3 shrink-0 rounded-full border"
                        />
                      )}
                      <span className={covered ? "" : "text-text-tertiary"}>
                        {i.label}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-5">
                <p className="text-text-tertiary text-xs font-semibold tracking-wide uppercase">
                  Decisions
                </p>
                {selected.items.filter((i) => i.kind === "decision").length ===
                0 ? (
                  <p className="text-muted-foreground mt-1 text-sm">
                    None recorded.
                  </p>
                ) : (
                  <ul className="mt-1 list-disc pl-5 text-sm">
                    {selected.items
                      .filter((i) => i.kind === "decision")
                      .map((i) => (
                        <li key={i.id}>{i.text}</li>
                      ))}
                  </ul>
                )}
              </div>

              <div className="mt-5">
                <p className="text-text-tertiary text-xs font-semibold tracking-wide uppercase">
                  Actions
                </p>
                {selected.items.filter((i) => i.kind === "action").length ===
                0 ? (
                  <p className="text-muted-foreground mt-1 text-sm">
                    None recorded.
                  </p>
                ) : (
                  <ul className="mt-1.5 flex flex-col gap-2">
                    {selected.items
                      .filter((i) => i.kind === "action")
                      .map((i) => (
                        <li
                          key={i.id}
                          className="flex items-center justify-between gap-3 text-sm"
                        >
                          <span
                            className={
                              i.status === "done"
                                ? "text-muted-foreground line-through"
                                : ""
                            }
                          >
                            {i.text}
                          </span>
                          <select
                            value={i.status}
                            disabled={busy}
                            onChange={(e) =>
                              setItemStatus(i.id, e.target.value)
                            }
                            className="border-border bg-card rounded-btn border px-2 py-0.5 text-xs capitalize"
                          >
                            <option value="open">open</option>
                            <option value="in_progress">in progress</option>
                            <option value="done">done</option>
                          </select>
                        </li>
                      ))}
                  </ul>
                )}
              </div>

              <IsoMrMinutesButton reviewId={selected.id} />
            </div>

            <div className="border-border flex items-center justify-between gap-2 border-t px-5 py-3">
              <button
                type="button"
                onClick={() => removeReview(selected.id)}
                disabled={busy}
                className="text-danger inline-flex items-center gap-1 text-sm font-medium disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setSelectedId(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
