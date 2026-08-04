"use client";

import { Fragment, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Card, Button, StatusChip } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { csrfHeaders } from "@/lib/csrf";

export type OrgRow = {
  id: string;
  name: string;
  billingEmail: string | null;
  users: number;
  planKey: string;
  planName: string;
  /** Effective: a paid plan only counts when the subscription status is active/trialing. */
  paid: boolean;
  status: string; // subscription status, or "free"
  billingCycle: string | null;
  /** Manual comp-grant expiry (ISO), or null for perpetual. */
  compExpiresAt: string | null;
  /** Server-computed: a paid comp whose expiry has already passed. */
  expired: boolean;
};

export type PlanOption = { key: string; name: string };

export type HistoryEntry = {
  at: string; // ISO
  planKey: string;
  billingCycle: string | null;
  expiresAt: string | null;
  actor: string;
};

const cls =
  "focus-visible:ring-ring rounded-md border bg-background px-2.5 py-1.5 text-sm outline-none focus-visible:ring-2";

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

const toDateInput = (iso: string | null) => (iso ? iso.slice(0, 10) : "");

/** One org's inline plan editor — mirrors the consultant-capacity per-row pattern. */
function PlanEditor({ org, plans }: { org: OrgRow; plans: PlanOption[] }) {
  const router = useRouter();
  const [planKey, setPlanKey] = useState(org.paid ? org.planKey : "free");
  const [cycle, setCycle] = useState<"monthly" | "annual">(
    (org.billingCycle as "monthly" | "annual") ?? "annual",
  );
  const [expiry, setExpiry] = useState(toDateInput(org.compExpiresAt));
  const [busy, setBusy] = useState(false);

  const effectiveCurrent = org.paid ? org.planKey : "free";
  const dirty =
    planKey !== effectiveCurrent ||
    (planKey !== "free" &&
      (cycle !== (org.billingCycle ?? "annual") ||
        expiry !== toDateInput(org.compExpiresAt)));

  async function apply() {
    if (busy || !dirty) return;
    setBusy(true);
    try {
      const body: Record<string, unknown> = { planKey };
      if (planKey !== "free") {
        body.billingCycle = cycle;
        body.expiresAt = expiry ? expiry : null; // null clears a prior expiry
      }
      const res = await fetch(`/api/admin/orgs/${org.id}/plan`, {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "");
      toast.success(
        planKey === "free"
          ? `${org.name} downgraded to Free`
          : `${org.name} set to ${plans.find((p) => p.key === planKey)?.name ?? planKey}${expiry ? ` (until ${fmt(expiry)})` : ""}`,
      );
      router.refresh();
    } catch (e) {
      toast.error(
        e instanceof Error && e.message ? e.message : "Could not update plan.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={planKey}
        onChange={(e) => setPlanKey(e.target.value)}
        className={cls}
        aria-label={`Plan for ${org.name}`}
      >
        {plans.map((p) => (
          <option key={p.key} value={p.key}>
            {p.name}
          </option>
        ))}
      </select>
      <select
        value={cycle}
        onChange={(e) => setCycle(e.target.value as "monthly" | "annual")}
        className={cls}
        disabled={planKey === "free"}
        aria-label={`Billing cycle for ${org.name}`}
      >
        <option value="annual">Annual</option>
        <option value="monthly">Monthly</option>
      </select>
      <label className="flex items-center gap-1.5 text-xs">
        <span className="text-muted-foreground">Expires</span>
        <input
          type="date"
          value={expiry}
          onChange={(e) => setExpiry(e.target.value)}
          className={cls}
          disabled={planKey === "free"}
          aria-label={`Comp expiry for ${org.name} (blank = perpetual)`}
        />
      </label>
      <Button onClick={apply} disabled={busy || !dirty} className="h-9 px-3">
        {busy ? "Saving…" : "Apply"}
      </Button>
    </div>
  );
}

export function OrgPlanTable({
  orgs,
  plans,
  historyByOrg,
}: {
  orgs: OrgRow[];
  plans: PlanOption[];
  historyByOrg: Record<string, HistoryEntry[]>;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return orgs;
    return orgs.filter(
      (o) =>
        o.name.toLowerCase().includes(needle) ||
        (o.billingEmail ?? "").toLowerCase().includes(needle) ||
        o.id.toLowerCase().includes(needle),
    );
  }, [q, orgs]);

  return (
    <Card padded={false} className="mt-6">
      <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
        <span className="text-sm font-semibold">
          Plan management ({filtered.length})
        </span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name, email or ID…"
          className={`${cls} w-64`}
        />
      </div>
      <p className="text-muted-foreground border-border border-b px-5 py-2 text-xs">
        Manual plan grants bypass Razorpay billing (no payment is taken) and are
        recorded in the audit log. Choosing <strong>Free</strong> cancels any
        paid subscription. Leave <strong>Expires</strong> blank for a perpetual
        comp, or set a date to auto-lapse to Free.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-muted-foreground border-border border-b text-left text-xs tracking-wide uppercase">
              <th className="px-5 py-2 font-semibold">Organisation</th>
              <th className="px-5 py-2 font-semibold">Users</th>
              <th className="px-5 py-2 font-semibold">Current plan</th>
              <th className="px-5 py-2 font-semibold">Set plan</th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {filtered.map((o) => {
              const history = historyByOrg[o.id] ?? [];
              const expired = o.expired;
              return (
                <Fragment key={o.id}>
                  <tr className="hover:bg-surface-muted align-top">
                    <td className="px-5 py-3">
                      <p className="font-medium">{o.name}</p>
                      <p className="text-muted-foreground text-xs">
                        {o.billingEmail ?? "No billing email"}
                      </p>
                    </td>
                    <td className="px-5 py-3 tabular-nums">{o.users}</td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusChip tone={o.paid ? "ok" : "idle"}>
                          {o.paid ? o.planName : "Free"}
                        </StatusChip>
                        {o.paid && o.status !== "active" && (
                          <span className="text-muted-foreground text-xs">
                            ({o.status})
                          </span>
                        )}
                        {o.paid && o.compExpiresAt && (
                          <StatusChip tone={expired ? "bad" : "risk"}>
                            {expired
                              ? "Expired"
                              : `Expires ${fmt(o.compExpiresAt)}`}
                          </StatusChip>
                        )}
                      </div>
                      {history.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setOpen((s) => ({ ...s, [o.id]: !s[o.id] }))
                          }
                          className="text-primary mt-1.5 text-xs font-semibold"
                        >
                          {open[o.id] ? "Hide" : "Show"} history (
                          {history.length})
                        </button>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <PlanEditor org={o} plans={plans} />
                    </td>
                  </tr>
                  {open[o.id] && history.length > 0 && (
                    <tr className="bg-surface-muted/50">
                      <td colSpan={4} className="px-5 py-3">
                        <p className="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase">
                          Plan change history
                        </p>
                        <ul className="space-y-1.5">
                          {history.map((h, i) => (
                            <li
                              key={`${h.at}-${i}`}
                              className="flex flex-wrap items-center gap-2 text-xs"
                            >
                              <span className="text-muted-foreground tabular-nums">
                                {fmt(h.at)}
                              </span>
                              <span className="font-medium">{h.planKey}</span>
                              {h.planKey !== "free" && h.billingCycle && (
                                <span className="text-muted-foreground">
                                  · {h.billingCycle}
                                </span>
                              )}
                              {h.expiresAt && (
                                <span className="text-muted-foreground">
                                  · expires {fmt(h.expiresAt)}
                                </span>
                              )}
                              <span className="text-muted-foreground">
                                · by {h.actor}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={4}
                  className="text-muted-foreground px-5 py-10 text-center text-sm"
                >
                  No organisations match “{q}”.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
