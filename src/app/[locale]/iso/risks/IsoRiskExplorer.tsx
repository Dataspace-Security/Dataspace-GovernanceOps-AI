"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import { MasterDetail } from "@/components/MasterDetail";
import {
  ISO_TREATMENTS,
  ISO_RISK_STATUSES,
  riskScore,
  riskBand,
  residualScore,
  type RiskBand,
} from "@/lib/iso/risk";
import { csrfHeaders } from "@/lib/csrf";
import { Plus, Trash2, Sparkles, Check, AlertTriangle } from "lucide-react";

type Risk = {
  id: string;
  title: string;
  asset: string | null;
  likelihood: number;
  impact: number;
  treatment: string;
  controlCodes: string[];
  ownerRole: string | null;
  status: string;
  residualLikelihood: number | null;
  residualImpact: number | null;
  acceptedBy: string | null;
  acceptedAt: string | null;
};

const BAND_VARIANT: Record<RiskBand, "neutral" | "warning" | "danger"> = {
  low: "neutral",
  medium: "warning",
  high: "danger",
  critical: "danger",
};
const BAND_DOT: Record<RiskBand, string> = {
  low: "bg-text-tertiary",
  medium: "bg-warning",
  high: "bg-danger",
  critical: "bg-danger",
};

export function IsoRiskExplorer({ risks }: { risks: Risk[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [asset, setAsset] = useState("");
  const [likelihood, setLikelihood] = useState(3);
  const [impact, setImpact] = useState(3);
  const [treatment, setTreatment] = useState("mitigate");
  const [controlCodes, setControlCodes] = useState("");
  const [suggesting, setSuggesting] = useState(false);
  const [suggestNote, setSuggestNote] = useState<string | null>(null);

  async function suggest() {
    if (!title.trim()) {
      setSuggestNote("Enter a risk title first.");
      return;
    }
    setSuggesting(true);
    setSuggestNote(null);
    try {
      const res = await fetch("/api/iso/risks/ai-suggest", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          title,
          asset: asset || null,
          likelihood,
          impact,
        }),
      });
      const b = await res.json().catch(() => null);
      if (res.ok && Array.isArray(b?.controlCodes)) {
        setControlCodes(b.controlCodes.join(", "));
        setSuggestNote(
          `${b.ai ? "AI" : "Suggested"}: ${b.rationale ?? ""}`.trim(),
        );
      } else {
        setSuggestNote(b?.error ?? "Could not suggest controls");
      }
    } catch (e) {
      setSuggestNote(e instanceof Error ? e.message : "Network error.");
    } finally {
      setSuggesting(false);
    }
  }

  async function create() {
    if (!title.trim()) {
      setError("A risk title is required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/risks", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          title,
          asset: asset || null,
          likelihood,
          impact,
          treatment,
          controlCodes: controlCodes
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the risk.");
        return;
      }
      setTitle("");
      setAsset("");
      setLikelihood(3);
      setImpact(3);
      setTreatment("mitigate");
      setControlCodes("");
      setSuggestNote(null);
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error.");
    } finally {
      setBusy(false);
    }
  }

  const num = (v: number, set: (n: number) => void, label: string) => (
    <label className="text-sm font-medium">
      {label}
      <select
        value={v}
        onChange={(e) => set(Number(e.target.value))}
        className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm"
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );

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
          <Plus className="mr-1 h-4 w-4" /> Add risk
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Add risk"
        title="Add risk"
        subtitle="Clause 6.1.2 — assess an information security risk"
        footer={
          <>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setOpen(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button size="sm" onClick={create} disabled={busy}>
              {busy ? "Saving…" : "Add risk"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Risk
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Unpatched internet-facing servers exploited"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Asset (optional)
            <Input
              value={asset}
              onChange={(e) => setAsset(e.target.value)}
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Treatment
            <select
              value={treatment}
              onChange={(e) => setTreatment(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm capitalize"
            >
              {ISO_TREATMENTS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          {num(likelihood, setLikelihood, "Likelihood (1–5)")}
          {num(impact, setImpact, "Impact (1–5)")}
          <label className="text-sm font-medium sm:col-span-2">
            <span className="flex items-center justify-between gap-2">
              Annex A controls (comma-separated codes, e.g. A.8.8, A.8.2)
              <button
                type="button"
                onClick={suggest}
                disabled={suggesting}
                className="text-primary inline-flex items-center gap-1 text-xs font-semibold disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {suggesting ? "Suggesting…" : "Suggest controls"}
              </button>
            </span>
            <Input
              value={controlCodes}
              onChange={(e) => setControlCodes(e.target.value)}
              placeholder="A.8.8, A.8.2"
              className="mt-1"
            />
          </label>
        </div>
        {suggestNote && (
          <p className="text-muted-foreground mt-2 text-xs">{suggestNote}</p>
        )}
        <p className="text-muted-foreground mt-2 text-sm">
          Inherent score: <strong>{riskScore(likelihood, impact)}</strong> ·{" "}
          <span className="capitalize">
            {riskBand(riskScore(likelihood, impact))}
          </span>
        </p>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {risks.length === 0 ? (
        <div className="rounded-card border-border bg-card text-muted-foreground flex flex-col items-center gap-2 border p-12 text-center text-sm">
          <AlertTriangle className="h-5 w-5 opacity-40" />
          No risks yet. Add the risks your ISMS must treat.
        </div>
      ) : (
        <MasterDetail
          items={risks}
          getId={(r) => r.id}
          search={(r, q) =>
            `${r.title} ${r.asset ?? ""} ${r.controlCodes.join(" ")}`
              .toLowerCase()
              .includes(q)
          }
          searchPlaceholder="Search risks"
          renderRow={(r, active) => {
            const band = riskBand(riskScore(r.likelihood, r.impact));
            return (
              <span className="flex items-start gap-2">
                <span
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${BAND_DOT[band]}`}
                  aria-hidden
                />
                <span className="min-w-0 flex-1">
                  <span
                    className={
                      active
                        ? "text-accent-foreground block truncate text-[13px] font-medium"
                        : "block truncate text-[13px] font-medium"
                    }
                  >
                    {r.title}
                  </span>
                  {r.asset && (
                    <span className="text-muted-foreground block truncate text-xs">
                      {r.asset}
                    </span>
                  )}
                </span>
              </span>
            );
          }}
          renderDetail={(r) => <RiskDetail risk={r} />}
        />
      )}
    </div>
  );
}

function RiskDetail({ risk }: { risk: Risk }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const score = riskScore(risk.likelihood, risk.impact);
  const band = riskBand(score);
  const residualSet =
    risk.residualLikelihood != null && risk.residualImpact != null;
  const rs = residualScore(risk.residualLikelihood, risk.residualImpact);

  async function patch(data: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/risks/${risk.id}`, {
        method: "PATCH",
        headers: { ...csrfHeaders(), "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) router.refresh();
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/risks/${risk.id}`, {
        method: "DELETE",
        headers: { ...csrfHeaders() },
      });
      if (res.ok) router.refresh();
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="p-6">
      <div className="mb-1 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight">{risk.title}</h2>
          {risk.asset && (
            <p className="text-muted-foreground mt-0.5 text-sm">{risk.asset}</p>
          )}
        </div>
        <Badge variant={BAND_VARIANT[band]} className="shrink-0">
          {score} · {band}
        </Badge>
      </div>

      <div className="text-muted-foreground mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span className="capitalize">
          Treatment: <span className="text-foreground">{risk.treatment}</span>
        </span>
        {risk.ownerRole && (
          <span>
            Owner: <span className="text-foreground">{risk.ownerRole}</span>
          </span>
        )}
        <span className="font-mono text-xs">
          {risk.controlCodes.length
            ? risk.controlCodes.join(", ")
            : "no controls"}
        </span>
      </div>

      {/* Residual risk */}
      <p className="text-text-tertiary mt-5 mb-1.5 text-[11px] font-semibold tracking-wide uppercase">
        Residual risk (after treatment)
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-muted-foreground flex items-center gap-1.5 text-sm">
          Likelihood
          <select
            value={risk.residualLikelihood ?? ""}
            disabled={busy}
            aria-label="Residual likelihood"
            onChange={(e) =>
              patch({
                residualLikelihood:
                  e.target.value === "" ? null : Number(e.target.value),
              })
            }
            className="border-border bg-card rounded-btn text-foreground border px-2 py-1.5 text-sm"
          >
            <option value="">–</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <span className="text-text-tertiary">×</span>
        <label className="text-muted-foreground flex items-center gap-1.5 text-sm">
          Impact
          <select
            value={risk.residualImpact ?? ""}
            disabled={busy}
            aria-label="Residual impact"
            onChange={(e) =>
              patch({
                residualImpact:
                  e.target.value === "" ? null : Number(e.target.value),
              })
            }
            className="border-border bg-card rounded-btn text-foreground border px-2 py-1.5 text-sm"
          >
            <option value="">–</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        {rs !== null && (
          <Badge variant={BAND_VARIANT[riskBand(rs)]}>
            residual {rs} · {riskBand(rs)}
          </Badge>
        )}
      </div>

      {/* Status + acceptance */}
      <div className="border-border mt-5 flex flex-wrap items-center gap-4 border-t pt-4">
        <label className="text-muted-foreground flex items-center gap-2 text-sm">
          Status
          <select
            value={risk.status}
            disabled={busy}
            onChange={(e) => patch({ status: e.target.value })}
            className="border-border bg-card rounded-btn text-foreground border px-2 py-1.5 text-sm capitalize"
          >
            {ISO_RISK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        {risk.acceptedBy ? (
          <span className="inline-flex items-center gap-2 text-sm">
            <Badge variant="neutral">
              <Check className="mr-0.5 inline h-3 w-3" />
              Accepted by {risk.acceptedBy}
              {risk.acceptedAt ? ` · ${risk.acceptedAt}` : ""}
            </Badge>
            <button
              type="button"
              onClick={() => patch({ accepted: false })}
              disabled={busy}
              className="text-muted-foreground text-xs underline"
            >
              revoke
            </button>
          </span>
        ) : (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => patch({ accepted: true })}
            disabled={busy || !residualSet}
            title={
              residualSet
                ? undefined
                : "Record residual likelihood × impact before accepting"
            }
          >
            Accept residual risk
          </Button>
        )}
      </div>

      <div className="mt-6">
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          className="text-danger inline-flex items-center gap-1.5 text-xs font-semibold"
        >
          <Trash2 className="h-3.5 w-3.5" /> Delete risk
        </button>
      </div>
    </div>
  );
}
