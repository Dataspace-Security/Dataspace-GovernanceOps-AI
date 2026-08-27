"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { FileCheck2, FileX2, Paperclip, Link2, Lock } from "lucide-react";
import { StatusChip } from "@/components/ui";
import { EvidenceLinkModal } from "@/components/EvidenceLinkModal";
import { cn } from "@/lib/utils";
import { csrfHeaders } from "@/lib/csrf";

type ItemStatus = "implemented" | "partial" | "not_implemented" | "na";

type QEvidence = {
  id: string;
  kind: string;
  label: string;
  url: string | null;
  status: string;
  source: string;
  uploadedAt: string;
};
type Question = {
  id: string;
  text: string;
  helpText: string | null;
  evidenceRequired: boolean;
  status: ItemStatus;
  evidence: QEvidence[];
};
type ControlDetail = {
  code: string;
  title: string;
  category: string;
  description: string;
  evidenceHint: string | null;
  frameworks: string[];
  questions: Question[];
};

const STATUSES: { key: ItemStatus; label: string }[] = [
  { key: "implemented", label: "Implemented" },
  { key: "partial", label: "Partial" },
  { key: "not_implemented", label: "Not impl." },
  { key: "na", label: "N/A" },
];
const activeCls = (k: ItemStatus) =>
  k === "implemented"
    ? "border-success bg-success/12 text-success"
    : k === "partial"
      ? "border-warning bg-warning/12 text-warning"
      : k === "not_implemented"
        ? "border-danger bg-danger/12 text-danger"
        : "border-border bg-surface-muted text-muted-foreground";
const Q_TONE: Record<ItemStatus, "ok" | "risk" | "bad" | "idle"> = {
  implemented: "ok",
  partial: "risk",
  not_implemented: "bad",
  na: "idle",
};
const Q_LABEL: Record<ItemStatus, string> = {
  implemented: "Done",
  partial: "Partial",
  not_implemented: "Open",
  na: "N/A",
};

/**
 * The per-control answering panel — requirement, named blocked prerequisite,
 * and each question answerable inline (status + evidence). Shared by the
 * Controls drawer and the Focus runner. Mount it keyed by controlId so it
 * resets cleanly per control. Read-only when `canEdit` is false.
 */
export function ControlAnswers({
  assessmentId,
  controlId,
  canEdit,
  blocked,
  prereqTitles,
  onAnswered,
}: {
  assessmentId: string;
  controlId: string;
  canEdit: boolean;
  blocked: boolean;
  prereqTitles: string[];
  /** Called after a successful answer/evidence change (e.g. to refresh a queue). */
  onAnswered?: () => void;
}) {
  const router = useRouter();
  const [detail, setDetail] = useState<ControlDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [linkItemId, setLinkItemId] = useState<string | null>(null);

  const url = `/api/controls/detail?assessmentId=${encodeURIComponent(
    assessmentId,
  )}&controlId=${encodeURIComponent(controlId)}`;

  // Mounted keyed by controlId, so this fetches once per control. Only async
  // callbacks set state (lint-safe).
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(url, { signal: ctrl.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error("Could not load control detail");
        return (await r.json()) as ControlDetail;
      })
      .then((d) => setDetail(d))
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setError(e instanceof Error ? e.message : "Failed to load");
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [url]);

  const reload = useCallback(async () => {
    const r = await fetch(url);
    if (r.ok) setDetail((await r.json()) as ControlDetail);
  }, [url]);

  const after = () => {
    router.refresh();
    onAnswered?.();
  };

  const answer = async (itemId: string, status: ItemStatus) => {
    if (!detail) return;
    const prev = detail;
    setDetail({
      ...detail,
      questions: detail.questions.map((q) =>
        q.id === itemId ? { ...q, status } : q,
      ),
    });
    setBusy(true);
    try {
      const r = await fetch("/api/compliance/item", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ itemId, status }),
      });
      if (!r.ok)
        throw new Error((await r.json()).error ?? "Could not save answer");
      after();
    } catch (e) {
      setDetail(prev);
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setBusy(false);
    }
  };

  const submitLink = async (url: string) => {
    if (!linkItemId) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/compliance/item/${linkItemId}/evidence`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ kind: "link", url }),
      });
      if (!r.ok) throw new Error("Could not attach evidence");
      toast.success("Evidence linked");
      setLinkItemId(null);
      await reload();
      after();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to attach");
    } finally {
      setBusy(false);
    }
  };

  const addFile = async (itemId: string, file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    setBusy(true);
    try {
      const r = await fetch(`/api/compliance/item/${itemId}/evidence`, {
        method: "POST",
        credentials: "include",
        headers: csrfHeaders(),
        body: fd,
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        throw new Error(data.error ?? `Upload failed (${r.status})`);
      }
      toast.success("Evidence attached");
      await reload();
      after();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to attach");
    } finally {
      setBusy(false);
    }
  };

  const answered = detail
    ? detail.questions.filter((q) => q.status !== "not_implemented").length
    : 0;

  return (
    <div className="flex flex-col gap-5">
      {blocked && (
        <div className="border-warning/40 bg-warning/10 text-warning flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Blocked — complete{" "}
            <span className="font-semibold">
              {prereqTitles.join(", ") || "its prerequisite"}
            </span>{" "}
            first. You can still record answers.
          </span>
        </div>
      )}

      <section>
        <h3 className="text-text-tertiary mb-2 text-xs font-bold tracking-wide uppercase">
          Requirement
        </h3>
        {loading ? (
          <p className="text-muted-foreground text-sm">Loading…</p>
        ) : (
          <p className="text-foreground/90 text-sm leading-relaxed">
            {detail?.description || "—"}
          </p>
        )}
        {(detail?.frameworks.length ?? 0) > 0 && (
          <div className="mt-3 flex flex-wrap gap-1">
            {detail?.frameworks.map((f) => (
              <span
                key={f}
                className="bg-surface-muted text-text-secondary rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase"
              >
                {f}
              </span>
            ))}
          </div>
        )}
      </section>

      <section>
        <h3 className="text-text-tertiary mb-2 text-xs font-bold tracking-wide uppercase">
          Questions{" "}
          {detail ? `· ${answered}/${detail.questions.length} answered` : ""}
        </h3>
        {loading ? (
          <p className="text-muted-foreground text-sm">Loading…</p>
        ) : error ? (
          <p className="text-danger text-sm">{error}</p>
        ) : detail && detail.questions.length > 0 ? (
          <ul className="flex flex-col gap-2.5">
            {detail.questions.map((q) => (
              <li
                key={q.id}
                className="border-border bg-surface-muted/40 rounded-lg border p-3"
              >
                <p className="text-sm font-medium">
                  {q.text}
                  {q.evidenceRequired && (
                    <span
                      className="text-primary ml-1.5 text-xs"
                      title="Evidence expected"
                    >
                      ★
                    </span>
                  )}
                </p>
                {q.helpText && (
                  <p className="text-muted-foreground mt-1 text-xs">
                    {q.helpText}
                  </p>
                )}

                {canEdit ? (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {STATUSES.map((s) => (
                      <button
                        key={s.key}
                        type="button"
                        disabled={busy}
                        aria-pressed={q.status === s.key}
                        onClick={() => answer(q.id, s.key)}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-xs font-semibold transition disabled:opacity-50",
                          q.status === s.key
                            ? activeCls(s.key)
                            : "border-border hover:bg-surface-muted text-muted-foreground",
                        )}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="mt-2">
                    <StatusChip tone={Q_TONE[q.status]}>
                      {Q_LABEL[q.status]}
                    </StatusChip>
                  </div>
                )}

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {q.evidence.map((e) => (
                    <span
                      key={e.id}
                      className="border-border inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px]"
                      title={e.label}
                    >
                      <FileCheck2 className="text-success h-3 w-3" />
                      <span className="max-w-[120px] truncate">{e.label}</span>
                      {e.source !== "manual" && (
                        <span className="text-text-tertiary">· {e.source}</span>
                      )}
                    </span>
                  ))}
                  {canEdit && (
                    <>
                      <button
                        type="button"
                        onClick={() => setLinkItemId(q.id)}
                        disabled={busy}
                        className="border-border hover:bg-surface-muted inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] disabled:opacity-50"
                      >
                        <Link2 className="h-3 w-3" /> Link
                      </button>
                      <label className="border-border hover:bg-surface-muted inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[11px]">
                        <Paperclip className="h-3 w-3" /> File
                        <input
                          type="file"
                          className="hidden"
                          disabled={busy}
                          onChange={(ev) => {
                            const f = ev.target.files?.[0];
                            if (f) addFile(q.id, f);
                            ev.target.value = "";
                          }}
                        />
                      </label>
                    </>
                  )}
                  {!canEdit && q.evidence.length === 0 && (
                    <span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
                      <FileX2 className="h-3.5 w-3.5" /> No evidence
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-sm">
            No questions mapped to this control.
          </p>
        )}
      </section>

      <EvidenceLinkModal
        open={linkItemId !== null}
        busy={busy}
        onClose={() => setLinkItemId(null)}
        onSubmit={submitLink}
      />
    </div>
  );
}
