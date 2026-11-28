"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Megaphone, Plus, Send, Download } from "lucide-react";
import { StatusChip } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";

type Rollup = {
  sent: number;
  opened: number;
  submitted: number;
  overdue: number;
};
export type CampaignRow = {
  id: string;
  name: string;
  status: string;
  dueAt: string | null;
  total: number;
  rollup: Rollup;
  responseRate: number;
};

const COHORTS = [
  { key: "all", label: "All franchises", dpaStates: null as string[] | null },
  {
    key: "needs_dpa",
    label: "Needs DPA (missing/expired)",
    dpaStates: ["missing", "expired"],
  },
  { key: "expiring", label: "DPA expiring soon", dpaStates: ["expiring_soon"] },
] as const;

export function CampaignManager({
  initialCampaigns,
  franchiseCount,
}: {
  initialCampaigns: CampaignRow[];
  franchiseCount: number;
}) {
  const router = useRouter();
  const [campaigns, setCampaigns] = useState(initialCampaigns);
  const [name, setName] = useState("");
  const [cohort, setCohort] = useState<(typeof COHORTS)[number]["key"]>("all");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    try {
      const res = await fetch("/api/campaigns");
      if (res.ok) setCampaigns((await res.json()).campaigns);
    } catch {
      // best-effort refresh; user can retry
    }
  }

  async function create() {
    setBusy(true);
    try {
      const dpaStates =
        COHORTS.find((c) => c.key === cohort)?.dpaStates ?? null;
      const res = await fetch("/api/campaigns", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ name: name.trim() || undefined, dpaStates }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success(`Campaign sent to ${data.campaign.total} franchise(s)`);
      setName("");
      await refresh();
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function remind(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/campaigns/${id}/remind`, {
        method: "POST",
        credentials: "include",
        headers: csrfHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success(`Reminded ${data.reminded} non-responder(s)`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const field = "rounded-btn border-border bg-card h-9 border px-2.5 text-sm";

  return (
    <div className="border-border bg-card rounded-card mt-3 border p-4">
      <div className="flex items-center gap-2">
        <span className="bg-accent text-primary grid h-8 w-8 place-items-center rounded-lg">
          <Megaphone className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold">
            DPA &amp; attestation campaigns
          </p>
          <p className="text-muted-foreground text-xs">
            Send DPAs + self-attestations to a franchise cohort and track
            responses.
          </p>
        </div>
      </div>

      {/* Create */}
      <div className="mt-4 flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-text-tertiary text-[11px] font-semibold tracking-wide uppercase">
            Campaign name
          </span>
          <input
            aria-label="Campaign name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Q2 franchise DPA drive"
            className={`${field} w-52`}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-text-tertiary text-[11px] font-semibold tracking-wide uppercase">
            Cohort
          </span>
          <select
            aria-label="Cohort"
            value={cohort}
            onChange={(e) => setCohort(e.target.value as typeof cohort)}
            className={field}
          >
            {COHORTS.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={create}
          disabled={busy || franchiseCount === 0}
          className="rounded-btn bg-primary text-primary-foreground hover:bg-primary-hover inline-flex h-9 items-center gap-1.5 px-4 text-sm font-semibold disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Launch campaign
        </button>
        {franchiseCount === 0 && (
          <span className="text-muted-foreground text-xs">
            No franchise processors yet.
          </span>
        )}
      </div>

      {/* List */}
      {campaigns.length === 0 ? (
        <p className="text-muted-foreground mt-4 text-sm">No campaigns yet.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {campaigns.map((c) => (
            <li
              key={c.id}
              className="border-border rounded-btn flex flex-wrap items-center gap-2 border p-2.5"
            >
              <span className="text-sm font-semibold">{c.name}</span>
              <span className="text-muted-foreground text-xs">
                {c.total} sent
                {c.dueAt ? ` · due ${c.dueAt}` : ""}
              </span>
              <div className="flex items-center gap-1.5">
                <StatusChip tone="ok">
                  {c.rollup.submitted} submitted
                </StatusChip>
                <StatusChip tone="idle">{c.rollup.opened} opened</StatusChip>
                <StatusChip tone={c.rollup.overdue > 0 ? "bad" : "idle"}>
                  {c.rollup.overdue} overdue
                </StatusChip>
                <span className="text-muted-foreground text-xs font-semibold">
                  {c.responseRate}% response
                </span>
              </div>
              <div className="ml-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => remind(c.id)}
                  disabled={busy}
                  className="rounded-btn border-border hover:bg-surface-muted inline-flex h-8 items-center gap-1.5 border px-2.5 text-xs font-semibold disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" /> Remind
                </button>
                <a
                  href={`/api/campaigns/${c.id}/export`}
                  className="rounded-btn border-border hover:bg-surface-muted inline-flex h-8 items-center gap-1.5 border px-2.5 text-xs font-semibold"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" /> CSV
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
