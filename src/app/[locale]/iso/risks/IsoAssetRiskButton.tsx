"use client";

import { useState } from "react";
import { useRouter, Link } from "@/i18n/navigation";
import { Button, Badge } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import { Boxes } from "lucide-react";
import { type RiskBand } from "@/lib/iso/risk";
import { csrfHeaders } from "@/lib/csrf";

type Candidate = {
  assetName: string;
  assetType: string;
  title: string;
  likelihood: number;
  impact: number;
  controlCodes: string[];
  rationale: string;
  score: number;
  band: RiskBand;
};

const BAND_VARIANT: Record<RiskBand, "neutral" | "warning" | "danger"> = {
  low: "neutral",
  medium: "warning",
  high: "danger",
  critical: "danger",
};

export function IsoAssetRiskButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ai, setAi] = useState(false);
  const [assetCount, setAssetCount] = useState<number | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setOpen(true);
    setLoading(true);
    setError(null);
    setCandidates([]);
    try {
      const res = await fetch("/api/iso/risks/from-assets", {
        method: "POST",
        headers: { ...csrfHeaders() },
      });
      const b = await res.json().catch(() => null);
      if (!res.ok) {
        setError(b?.error ?? "Could not generate candidates.");
        return;
      }
      const list = (b.candidates ?? []) as Candidate[];
      setCandidates(list);
      setAi(Boolean(b.ai));
      setAssetCount(typeof b.assetCount === "number" ? b.assetCount : null);
      setPicked(new Set(list.map((_, i) => i))); // default: all selected
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error.");
    } finally {
      setLoading(false);
    }
  }

  function toggle(i: number) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  async function addSelected() {
    const chosen = candidates.filter((_, i) => picked.has(i));
    if (chosen.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/risks/from-assets", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          accept: chosen.map((c) => ({
            assetName: c.assetName,
            title: c.title,
            likelihood: c.likelihood,
            impact: c.impact,
            controlCodes: c.controlCodes,
          })),
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the selected risks.");
        return;
      }
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button size="sm" variant="secondary" onClick={load}>
        <Boxes className="mr-1 h-4 w-4" /> Suggest from assets
      </Button>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Suggest risks from assets"
        title="Suggest risks from assets"
        subtitle="ISO 27005 — candidate risks derived from your asset inventory. Review and add the ones that apply."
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
            <Button
              size="sm"
              onClick={addSelected}
              disabled={busy || picked.size === 0}
            >
              {busy ? "Adding…" : `Add selected (${picked.size})`}
            </Button>
          </>
        }
      >
        {loading ? (
          <p className="text-muted-foreground text-sm">
            Generating candidates…
          </p>
        ) : assetCount === 0 ? (
          <div className="text-muted-foreground text-sm">
            <p>No assets recorded yet — the asset inventory drives this.</p>
            <Link
              href="/iso/assets"
              className="text-primary mt-2 inline-flex items-center gap-1 font-medium"
            >
              <Boxes className="h-4 w-4" /> Go to the asset inventory
            </Link>
          </div>
        ) : candidates.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No new candidate risks — every suggestion for your current assets is
            already in the register.
          </p>
        ) : (
          <div>
            <div className="mb-3 flex items-center gap-2">
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  ai
                    ? "bg-accent text-accent-foreground"
                    : "bg-surface-muted text-muted-foreground border-border border"
                }`}
              >
                {ai ? "AI" : "Rule-based"}
              </span>
              <span className="text-muted-foreground text-xs">
                {candidates.length} candidate
                {candidates.length === 1 ? "" : "s"} from {assetCount} asset
                {assetCount === 1 ? "" : "s"}
              </span>
            </div>

            <ul className="flex flex-col gap-2">
              {candidates.map((c, i) => (
                <li
                  key={i}
                  className={`rounded-card border p-3 ${
                    picked.has(i) ? "border-primary" : "border-border"
                  }`}
                >
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={picked.has(i)}
                      onChange={() => toggle(i)}
                      className="mt-1 h-4 w-4 shrink-0"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="text-sm font-medium">{c.title}</span>
                        <Badge
                          variant={BAND_VARIANT[c.band]}
                          className="shrink-0"
                        >
                          {c.score} · {c.band}
                        </Badge>
                      </span>
                      <span className="text-muted-foreground mt-0.5 block text-xs">
                        {c.assetName} · L{c.likelihood}×I{c.impact}
                      </span>
                      <span className="text-muted-foreground mt-1 block text-xs">
                        {c.rationale}
                      </span>
                      {c.controlCodes.length > 0 && (
                        <span className="text-muted-foreground mt-1 block font-mono text-xs">
                          {c.controlCodes.join(", ")}
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}
        {error && <p className="text-danger mt-3 text-sm">{error}</p>}
      </Drawer>
    </>
  );
}
