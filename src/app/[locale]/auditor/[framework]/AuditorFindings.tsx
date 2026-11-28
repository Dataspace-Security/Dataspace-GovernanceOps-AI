"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge } from "@/components/ui";
import {
  FINDING_SEVERITIES,
  FINDING_STATUSES,
  type AuditFindingView,
} from "@/lib/auditor/findings-types";
import { Plus, Trash2, Pencil } from "lucide-react";
import { csrfHeaders } from "@/lib/csrf";

const SEVERITY_VARIANT: Record<string, "danger" | "warning" | "neutral"> = {
  high: "danger",
  medium: "warning",
  low: "neutral",
};

type ControlOpt = { code: string; title: string };

export function AuditorFindings({
  framework,
  controls,
  findings,
}: {
  framework: string;
  controls: ControlOpt[];
  findings: AuditFindingView[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);

  // New-finding form state.
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [severity, setSeverity] = useState<string>("medium");
  const [controlCode, setControlCode] = useState<string>("");

  const reset = () => {
    setTitle("");
    setDetail("");
    setSeverity("medium");
    setControlCode("");
    setError(null);
  };

  async function create() {
    if (!title.trim() || !detail.trim()) {
      setError("Title and detail are required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auditor/findings", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          framework,
          title,
          detail,
          severity,
          controlCode: controlCode || null,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setError(body?.error ?? "Could not save the finding.");
        return;
      }
      reset();
      setOpen(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function patch(id: string, data: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch(`/api/auditor/findings/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify(data),
      });
      if (res.ok) {
        setEditId(null);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/auditor/findings/${id}`, {
        method: "DELETE",
        headers: csrfHeaders(),
        credentials: "include",
      });
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-muted-foreground text-sm">
          {findings.length} finding{findings.length === 1 ? "" : "s"} recorded
        </p>
        <Button
          size="sm"
          variant={open ? "secondary" : "primary"}
          onClick={() => {
            reset();
            setOpen((v) => !v);
          }}
        >
          {open ? (
            "Cancel"
          ) : (
            <>
              <Plus className="mr-1 h-4 w-4" /> New finding
            </>
          )}
        </Button>
      </div>

      {open && (
        <div className="rounded-card border-border bg-surface-muted mb-4 border p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium sm:col-span-2">
              Title
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Encryption at rest not enforced on backups"
                className="mt-1"
              />
            </label>
            <label className="text-sm font-medium">
              Severity
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm capitalize"
              >
                {FINDING_SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium">
              Control (optional)
              <select
                value={controlCode}
                onChange={(e) => setControlCode(e.target.value)}
                className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
              >
                <option value="">Framework-level (no specific control)</option>
                {controls.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium sm:col-span-2">
              Detail
              <textarea
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
                rows={3}
                placeholder="Observation, impact, and recommendation."
                className="border-border bg-card rounded-card mt-1 w-full border px-3 py-2 text-sm"
              />
            </label>
          </div>
          {error && <p className="text-danger mt-2 text-sm">{error}</p>}
          <div className="mt-3">
            <Button size="sm" onClick={create} disabled={busy}>
              {busy ? "Saving…" : "Save finding"}
            </Button>
          </div>
        </div>
      )}

      {findings.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No findings yet. Record observations against controls as you review.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {findings.map((f) => (
            <li
              key={f.id}
              className="rounded-card border-border bg-card border p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={SEVERITY_VARIANT[f.severity] ?? "neutral"}>
                  {f.severity.toUpperCase()}
                </Badge>
                {f.controlCode && (
                  <span className="text-text-tertiary font-mono text-[11px]">
                    {f.controlCode}
                  </span>
                )}
                <span className="font-semibold">{f.title}</span>
                <span className="text-muted-foreground ml-auto text-xs capitalize">
                  {f.status}
                </span>
              </div>
              <p className="text-muted-foreground mt-1 text-sm whitespace-pre-wrap">
                {f.detail}
              </p>
              <div className="text-text-tertiary mt-2 flex items-center gap-3 text-[11px]">
                <span>by {f.authorName}</span>
                {f.mine && (
                  <>
                    <select
                      value={f.status}
                      disabled={busy}
                      onChange={(e) => patch(f.id, { status: e.target.value })}
                      className="border-border bg-card rounded-btn border px-2 py-0.5 text-[11px] capitalize"
                    >
                      {FINDING_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setEditId((id) => (id === f.id ? null : f.id))
                      }
                      className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(f.id)}
                      disabled={busy}
                      className="text-danger inline-flex items-center gap-1"
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  </>
                )}
              </div>
              {editId === f.id && f.mine && (
                <EditRow finding={f} busy={busy} onSave={patch} />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function EditRow({
  finding,
  busy,
  onSave,
}: {
  finding: AuditFindingView;
  busy: boolean;
  onSave: (id: string, data: Record<string, unknown>) => void;
}) {
  const [title, setTitle] = useState(finding.title);
  const [detail, setDetail] = useState(finding.detail);
  const [severity, setSeverity] = useState(finding.severity);
  return (
    <div className="border-border mt-3 grid gap-2 border-t pt-3">
      <Input value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea
        value={detail}
        onChange={(e) => setDetail(e.target.value)}
        rows={3}
        className="border-border bg-card rounded-card w-full border px-3 py-2 text-sm"
      />
      <div className="flex items-center gap-2">
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          className="border-border bg-card rounded-btn border px-2 py-1 text-sm capitalize"
        >
          {FINDING_SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <Button
          size="sm"
          disabled={busy}
          onClick={() => onSave(finding.id, { title, detail, severity })}
        >
          Save
        </Button>
      </div>
    </div>
  );
}
