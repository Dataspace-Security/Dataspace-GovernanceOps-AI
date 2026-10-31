"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus, Sparkles, Trash2, Check } from "lucide-react";
import { Card, Button, Input, StatusChip } from "@/components/ui";
import { riskBand, riskScore } from "@/lib/dpia/risk";
import type { LinkOption } from "@/lib/dpia/queries";
import { csrfHeaders } from "@/lib/csrf";

type RiskRow = {
  id: string;
  description: string;
  likelihood: number;
  severity: number;
  mitigation: string;
  mitigationOwner: string;
  mitigated: boolean;
};
type LinkRow = { id: string; kind: string; label: string };
type Dpia = {
  id: string;
  status: string;
  title: string;
  processingDesc: string;
  necessity: string;
  proportionality: string;
  owner: string;
  inherentLikelihood: number;
  inherentSeverity: number;
  decision: string;
  risks: RiskRow[];
  links: LinkRow[];
};

const BAND_TONE: Record<string, "ok" | "risk" | "bad" | "idle"> = {
  low: "ok",
  medium: "risk",
  high: "bad",
  severe: "bad",
};
const SCALE = [1, 2, 3, 4, 5];

export function DpiaWorkflow({
  dpia,
  linkOptions,
}: {
  dpia: Dpia;
  linkOptions: { systems: LinkOption[]; ropa: LinkOption[] };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState({
    necessity: dpia.necessity,
    proportionality: dpia.proportionality,
    owner: dpia.owner,
    inherentLikelihood: dpia.inherentLikelihood,
    inherentSeverity: dpia.inherentSeverity,
  });
  const [newRisk, setNewRisk] = useState({
    description: "",
    likelihood: 3,
    severity: 3,
  });
  const editable = dpia.status === "draft" || dpia.status === "in_review";

  async function patch(body: Record<string, unknown>, ok = "Saved") {
    setBusy(true);
    try {
      const res = await fetch(`/api/dpia/${dpia.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success(ok);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function aiSuggest() {
    setBusy(true);
    try {
      const res = await fetch(`/api/dpia/${dpia.id}/ai-suggest`, {
        method: "POST",
        headers: { ...csrfHeaders() },
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success(`${data.added} risk(s) suggested`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Questionnaire */}
      <Card>
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          Assessment
        </p>
        {dpia.processingDesc && (
          <p className="mt-2 text-sm whitespace-pre-wrap">
            {dpia.processingDesc}
          </p>
        )}
        <div className="mt-3 flex flex-col gap-3">
          <label className="text-sm font-medium">
            Necessity
            <textarea
              disabled={!editable}
              value={q.necessity}
              onChange={(e) => setQ({ ...q, necessity: e.target.value })}
              rows={2}
              placeholder="Why is this processing necessary for the stated purpose?"
              className="border-border bg-card mt-1 w-full rounded-md border p-2 text-sm font-normal disabled:opacity-60"
            />
          </label>
          <label className="text-sm font-medium">
            Proportionality
            <textarea
              disabled={!editable}
              value={q.proportionality}
              onChange={(e) => setQ({ ...q, proportionality: e.target.value })}
              rows={2}
              placeholder="Is the processing proportionate to the benefit, with the least data needed?"
              className="border-border bg-card mt-1 w-full rounded-md border p-2 text-sm font-normal disabled:opacity-60"
            />
          </label>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm font-medium">
              Owner
              <Input
                disabled={!editable}
                value={q.owner}
                onChange={(e) => setQ({ ...q, owner: e.target.value })}
                placeholder="DPO / accountable owner"
                className="mt-1"
              />
            </label>
            <label className="text-sm font-medium">
              Inherent likelihood
              <select
                disabled={!editable}
                value={q.inherentLikelihood}
                onChange={(e) =>
                  setQ({ ...q, inherentLikelihood: Number(e.target.value) })
                }
                className="border-border bg-card mt-1 block h-10 rounded-md border px-3 text-sm font-normal"
              >
                {SCALE.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium">
              Inherent severity
              <select
                disabled={!editable}
                value={q.inherentSeverity}
                onChange={(e) =>
                  setQ({ ...q, inherentSeverity: Number(e.target.value) })
                }
                className="border-border bg-card mt-1 block h-10 rounded-md border px-3 text-sm font-normal"
              >
                {SCALE.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {editable && (
            <Button
              onClick={() => patch({ action: "edit", ...q })}
              disabled={busy}
              variant="secondary"
            >
              Save assessment
            </Button>
          )}
        </div>
      </Card>

      {/* Risks */}
      <Card>
        <div className="flex items-center justify-between">
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            Risks &amp; mitigations
          </p>
          {editable && (
            <Button
              onClick={aiSuggest}
              disabled={busy}
              variant="ghost"
              size="sm"
            >
              <Sparkles className="h-4 w-4" /> Suggest risks
            </Button>
          )}
        </div>

        {dpia.risks.length === 0 ? (
          <p className="text-muted-foreground mt-2 text-sm">
            No risks recorded yet.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {dpia.risks.map((r) => {
              const band = riskBand(riskScore(r.likelihood, r.severity));
              return (
                <li
                  key={r.id}
                  className="border-border rounded-md border p-2.5 text-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="min-w-0">{r.description}</span>
                    <StatusChip tone={BAND_TONE[band]}>{band}</StatusChip>
                  </div>
                  <p className="text-text-tertiary mt-1 text-xs">
                    L{r.likelihood} × S{r.severity}
                    {r.mitigation ? ` · ${r.mitigation}` : ""}
                  </p>
                  {editable && (
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          patch(
                            {
                              action: "update_risk",
                              riskId: r.id,
                              mitigated: !r.mitigated,
                            },
                            r.mitigated ? "Reopened" : "Marked mitigated",
                          )
                        }
                        className="border-border hover:bg-surface-muted inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold"
                      >
                        <Check className="h-3 w-3" />
                        {r.mitigated ? "Mitigated" : "Mark mitigated"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          patch(
                            { action: "remove_risk", riskId: r.id },
                            "Removed",
                          )
                        }
                        className="text-danger hover:bg-danger/10 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
                      >
                        <Trash2 className="h-3 w-3" /> Remove
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {editable && (
          <div className="border-border mt-3 flex flex-wrap items-end gap-2 border-t pt-3">
            <Input
              placeholder="New risk to data principals"
              value={newRisk.description}
              onChange={(e) =>
                setNewRisk({ ...newRisk, description: e.target.value })
              }
              className="min-w-48 flex-1"
            />
            <select
              value={newRisk.likelihood}
              onChange={(e) =>
                setNewRisk({ ...newRisk, likelihood: Number(e.target.value) })
              }
              aria-label="Likelihood"
              className="border-border bg-card h-10 rounded-md border px-2 text-sm"
            >
              {SCALE.map((n) => (
                <option key={n} value={n}>
                  L{n}
                </option>
              ))}
            </select>
            <select
              value={newRisk.severity}
              onChange={(e) =>
                setNewRisk({ ...newRisk, severity: Number(e.target.value) })
              }
              aria-label="Severity"
              className="border-border bg-card h-10 rounded-md border px-2 text-sm"
            >
              {SCALE.map((n) => (
                <option key={n} value={n}>
                  S{n}
                </option>
              ))}
            </select>
            <Button
              onClick={() => {
                if (!newRisk.description) return;
                patch({ action: "add_risk", ...newRisk }, "Risk added");
                setNewRisk({ description: "", likelihood: 3, severity: 3 });
              }}
              disabled={busy || !newRisk.description}
            >
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
        )}
      </Card>

      {/* Linkage */}
      <Card>
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          Linked systems &amp; records
        </p>
        {dpia.links.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {dpia.links.map((l) => (
              <li key={l.id}>
                <StatusChip tone="idle">
                  {l.kind}: {l.label}
                  {editable && (
                    <button
                      type="button"
                      onClick={() =>
                        patch(
                          { action: "remove_link", linkId: l.id },
                          "Unlinked",
                        )
                      }
                      className="ml-1.5"
                      aria-label="Remove link"
                    >
                      ×
                    </button>
                  )}
                </StatusChip>
              </li>
            ))}
          </ul>
        )}
        {editable && (
          <div className="mt-3 flex flex-wrap gap-2">
            <select
              disabled={busy}
              aria-label="Link a system or record"
              defaultValue=""
              onChange={(e) => {
                const [kind, refId] = e.target.value.split("::");
                if (!kind) return;
                const opt = (
                  kind === "system" ? linkOptions.systems : linkOptions.ropa
                ).find((o) => o.id === refId);
                if (opt)
                  patch(
                    { action: "add_link", kind, refId, label: opt.label },
                    "Linked",
                  );
                e.target.value = "";
              }}
              className="border-border bg-card h-10 rounded-md border px-3 text-sm"
            >
              <option value="">+ Link a system or RoPA record…</option>
              {linkOptions.systems.length > 0 && (
                <optgroup label="Systems">
                  {linkOptions.systems.map((s) => (
                    <option key={s.id} value={`system::${s.id}`}>
                      {s.label}
                    </option>
                  ))}
                </optgroup>
              )}
              {linkOptions.ropa.length > 0 && (
                <optgroup label="RoPA">
                  {linkOptions.ropa.map((r) => (
                    <option key={r.id} value={`ropa::${r.id}`}>
                      {r.label}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
        )}
      </Card>

      {/* Sign-off */}
      <Card>
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          Sign-off
        </p>
        {dpia.decision && (
          <p className="mt-2 text-sm whitespace-pre-wrap">{dpia.decision}</p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {dpia.status === "draft" && (
            <Button
              onClick={() =>
                patch({ action: "submit" }, "Submitted for review")
              }
              disabled={busy}
            >
              Submit for review
            </Button>
          )}
          {dpia.status === "in_review" && (
            <>
              <Button
                onClick={() => patch({ action: "approve" }, "Approved")}
                disabled={busy}
              >
                Approve
              </Button>
              <Button
                onClick={() => patch({ action: "reject" }, "Rejected")}
                disabled={busy}
                variant="danger"
              >
                Reject
              </Button>
            </>
          )}
          {(dpia.status === "approved" || dpia.status === "rejected") && (
            <StatusChip tone={dpia.status === "approved" ? "ok" : "bad"}>
              {dpia.status}
            </StatusChip>
          )}
        </div>
      </Card>
    </div>
  );
}
