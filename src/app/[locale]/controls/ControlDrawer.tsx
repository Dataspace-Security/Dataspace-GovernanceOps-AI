"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Loader2 } from "lucide-react";
import { Drawer } from "@/components/Drawer";
import { Button, StatusChip } from "@/components/ui";
import { ControlAnswers } from "./ControlAnswers";
import type { ControlCard, ControlCardStatus } from "@/lib/program/queries";
import { csrfHeaders } from "@/lib/csrf";

const CARD_TONE: Record<ControlCardStatus, "ok" | "risk" | "bad"> = {
  implemented: "ok",
  in_progress: "risk",
  not_started: "bad",
};
const CARD_LABEL: Record<ControlCardStatus, string> = {
  implemented: "Implemented",
  in_progress: "In progress",
  not_started: "Not started",
};

/**
 * Slide-over control detail for the Controls register ("All controls" view).
 * Wraps the shared <ControlAnswers> answer panel with ownership + the drawer
 * chrome. The Focus runner uses <ControlAnswers> directly.
 */
export function ControlDrawer({
  card,
  assessmentId,
  canEdit,
  codeToTitle,
  onClose,
}: {
  card: ControlCard | null;
  assessmentId: string | null;
  canEdit: boolean;
  /** Control code → title, so a blocked control names its prerequisite. */
  codeToTitle: Record<string, string>;
  onClose: () => void;
}) {
  const router = useRouter();
  const [owner, setOwner] = useState("");
  const [reviewer, setReviewer] = useState("");
  const [saving, setSaving] = useState(false);

  // Reset ownership fields when a different control opens (sanctioned
  // adjust-state-during-render pattern; avoids setState-in-effect lint).
  const [shownId, setShownId] = useState<string | null>(null);
  if (card && card.controlId !== shownId) {
    setShownId(card.controlId);
    setOwner(card.owner ?? "");
    setReviewer(card.reviewer ?? "");
  } else if (!card && shownId !== null) {
    setShownId(null);
  }

  const ownershipDirty =
    !!card &&
    (owner !== (card.owner ?? "") || reviewer !== (card.reviewer ?? ""));

  const saveOwnership = useCallback(async () => {
    if (!card) return;
    setSaving(true);
    try {
      const r = await fetch("/api/controls/ownership", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          controlId: card.controlId,
          ownerLabel: owner || null,
          reviewerLabel: reviewer || null,
          lastReviewedAt: new Date().toISOString(),
        }),
      });
      if (!r.ok)
        throw new Error((await r.json()).error ?? "Could not save ownership");
      toast.success("Ownership saved");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }, [card, owner, reviewer, router]);

  const prereqs = card
    ? card.blockedByCodes.map((c) => codeToTitle[c] ?? c)
    : [];

  return (
    <Drawer
      open={!!card}
      onClose={onClose}
      title={card ? card.title : undefined}
      subtitle={
        card ? (
          <span className="inline-flex items-center gap-2">
            <span className="font-semibold tracking-wide uppercase">
              {card.code}
            </span>
            <span aria-hidden>·</span>
            {card.category}
          </span>
        ) : undefined
      }
      footer={
        card ? (
          <div className="flex w-full items-center justify-between gap-2">
            <StatusChip tone={CARD_TONE[card.status]}>
              {CARD_LABEL[card.status]}
            </StatusChip>
            {canEdit ? (
              <Button
                onClick={saveOwnership}
                disabled={!ownershipDirty || saving}
                size="sm"
                variant="outline"
                aria-label="Save ownership"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Save ownership"
                )}
              </Button>
            ) : (
              <Button onClick={onClose} variant="outline" size="sm">
                Close
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      {card && assessmentId && (
        <div className="flex flex-col gap-6">
          <ControlAnswers
            key={card.controlId}
            assessmentId={assessmentId}
            controlId={card.controlId}
            canEdit={canEdit}
            blocked={card.blocked}
            prereqTitles={prereqs}
          />

          {/* Ownership */}
          <section>
            <h3 className="text-text-tertiary mb-2 text-xs font-bold tracking-wide uppercase">
              Ownership
            </h3>
            {canEdit ? (
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-muted-foreground">Owner</span>
                  <input
                    value={owner}
                    onChange={(e) => setOwner(e.target.value)}
                    placeholder="Unassigned"
                    className="border-border bg-card rounded-md border px-2 py-1.5 text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-muted-foreground">Reviewer</span>
                  <input
                    value={reviewer}
                    onChange={(e) => setReviewer(e.target.value)}
                    placeholder="None"
                    className="border-border bg-card rounded-md border px-2 py-1.5 text-sm"
                  />
                </label>
              </div>
            ) : (
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-muted-foreground text-xs">Owner</dt>
                  <dd>{card.owner ?? "Unassigned"}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">Reviewer</dt>
                  <dd>{card.reviewer ?? "None"}</dd>
                </div>
              </dl>
            )}
            <p className="text-text-tertiary mt-2 text-xs">
              Last reviewed: {card.lastReviewed ?? "—"}
            </p>
          </section>
        </div>
      )}
    </Drawer>
  );
}
