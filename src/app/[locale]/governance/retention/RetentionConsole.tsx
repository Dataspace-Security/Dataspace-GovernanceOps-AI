"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";
import { Button, StatusChip } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import { MasterDetail } from "@/components/MasterDetail";
import { Link } from "@/i18n/navigation";
import { csrfHeaders } from "@/lib/csrf";
import type {
  RetentionPolicyRow,
  RetentionWorklist,
  RetentionWorklistRow,
} from "@/lib/governance/retention-queries";
import type { RetentionDueState } from "@/lib/governance/retention";

type Scope = RetentionPolicyRow["scope"];
type Trigger = RetentionPolicyRow["trigger"];

const SCOPES: Scope[] = ["category", "store", "purpose"];
const TRIGGERS: Trigger[] = [
  "purpose_served",
  "consent_withdrawn",
  "fixed_duration",
];
const SCOPE_LABEL: Record<Scope, string> = {
  category: "Data category",
  store: "Data store",
  purpose: "Consent purpose",
};
const TRIGGER_LABEL: Record<Trigger, string> = {
  purpose_served: "Purpose served",
  consent_withdrawn: "Consent withdrawn",
  fixed_duration: "Fixed duration",
};

const cls =
  "border-border focus:ring-primary/30 rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

/**
 * Retention workspace: a "Worklist" tab (data stores due for erasure, with
 * erase / extend / hold actions) and a "Policies" tab (the rule register as a
 * master–detail explorer). Erasure is never automatic — the worklist records a
 * decision and re-derives state from the action log.
 */
export function RetentionConsole({
  policies,
  worklist,
}: {
  policies: RetentionPolicyRow[];
  worklist: RetentionWorklist;
}) {
  const [tab, setTab] = useState<"worklist" | "policies">("worklist");

  return (
    <div className="mt-6">
      <div className="border-border mb-4 flex gap-1 border-b">
        {(
          [
            ["worklist", "Worklist"],
            ["policies", "Policies"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={
              tab === key
                ? "border-primary text-primary -mb-px border-b-2 px-3 py-2 text-sm font-medium"
                : "text-muted-foreground hover:text-foreground -mb-px border-b-2 border-transparent px-3 py-2 text-sm font-medium"
            }
          >
            {label}
            {key === "worklist" && worklist.summary.overdue > 0 ? (
              <span className="bg-danger ml-2 rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-white">
                {worklist.summary.overdue}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {tab === "worklist" ? (
        <RetentionWorklistView worklist={worklist} />
      ) : (
        <PolicyExplorer policies={policies} />
      )}
    </div>
  );
}

// ── Worklist ──────────────────────────────────────────────────────────────────

const STATE_META: Record<
  RetentionDueState,
  { tone: "ok" | "risk" | "bad" | "idle"; label: string }
> = {
  overdue: { tone: "bad", label: "Overdue" },
  due_soon: { tone: "risk", label: "Due soon" },
  ok: { tone: "ok", label: "Within period" },
  hold: { tone: "idle", label: "On hold" },
  none: { tone: "idle", label: "Untracked" },
};

function RetentionWorklistView({ worklist }: { worklist: RetentionWorklist }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const s = worklist.summary;

  async function act(row: RetentionWorklistRow, action: string) {
    setBusy(`${row.subjectRef}:${action}`);
    try {
      const res = await fetch("/api/retention/action", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          subjectRef: row.subjectRef,
          subjectLabel: row.name,
          action,
          policyId: row.policyId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success(
        action === "erase"
          ? "Erasure recorded"
          : action === "extend"
            ? "Retention extended"
            : action === "hold"
              ? "Legal hold placed"
              : "Hold released",
      );
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  const cells: { label: string; value: number; tone: string }[] = [
    { label: "Overdue", value: s.overdue, tone: "text-danger" },
    { label: "Due soon", value: s.dueSoon, tone: "text-warning" },
    { label: "Within period", value: s.ok, tone: "text-success" },
    { label: "On hold", value: s.onHold, tone: "text-text-tertiary" },
    { label: "Untracked", value: s.untracked, tone: "text-text-tertiary" },
  ];

  return (
    <div>
      <div className="border-border bg-surface mb-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border sm:grid-cols-5">
        {cells.map((c) => (
          <div key={c.label} className="bg-card p-3">
            <div className={`text-2xl font-bold tabular-nums ${c.tone}`}>
              {c.value}
            </div>
            <div className="text-text-tertiary text-xs">{c.label}</div>
          </div>
        ))}
      </div>

      {worklist.rows.length === 0 ? (
        <p className="text-muted-foreground mt-4 text-sm">
          No data stores mapped yet. Add them in the{" "}
          <Link
            href="/governance/data-stores"
            className="text-primary underline"
          >
            Data Stores
          </Link>{" "}
          register and set a retention period (or a policy) to start tracking
          erasure.
        </p>
      ) : (
        <div className="border-border overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-surface text-text-tertiary text-left text-xs">
              <tr>
                <th className="px-3 py-2 font-medium">Data store</th>
                <th className="px-3 py-2 font-medium">Retention basis</th>
                <th className="px-3 py-2 font-medium">Erase by</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {worklist.rows.map((r) => {
                const meta = r.erased
                  ? { tone: "idle" as const, label: "Erased" }
                  : STATE_META[r.state];
                const rowBusy = busy?.startsWith(`${r.subjectRef}:`) ?? false;
                return (
                  <tr key={r.subjectRef} className="border-border border-t">
                    <td className="px-3 py-2">
                      <div className="font-medium">{r.name}</div>
                      {r.categories.length > 0 && (
                        <div className="text-text-tertiary text-xs">
                          {r.categories.join(", ")}
                        </div>
                      )}
                    </td>
                    <td className="text-muted-foreground px-3 py-2 text-xs">
                      {r.basis}
                      {r.periodDays != null ? ` · ${r.periodDays}d` : ""}
                    </td>
                    <td className="px-3 py-2 tabular-nums">
                      {r.eraseBy ?? "—"}
                    </td>
                    <td className="px-3 py-2">
                      <StatusChip tone={meta.tone}>{meta.label}</StatusChip>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1.5">
                        {!r.erased && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={rowBusy}
                            onClick={() => act(r, "erase")}
                          >
                            Erase
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={rowBusy}
                          onClick={() => act(r, "extend")}
                        >
                          Extend
                        </Button>
                        {r.onHold ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={rowBusy}
                            onClick={() => act(r, "release")}
                          >
                            Release
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={rowBusy}
                            onClick={() => act(r, "hold")}
                          >
                            Hold
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Policy explorer (RET-2) ───────────────────────────────────────────────────

function PolicyExplorer({ policies }: { policies: RetentionPolicyRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [scope, setScope] = useState<Scope>("category");
  const [targetRef, setTargetRef] = useState("");
  const [periodDays, setPeriodDays] = useState("365");
  const [trigger, setTrigger] = useState<Trigger>("purpose_served");
  const [busy, setBusy] = useState(false);

  async function create() {
    const days = parseInt(periodDays, 10);
    if (!name.trim() || !Number.isFinite(days) || days < 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/retention", {
        method: "POST",
        credentials: "include",
        headers: { ...csrfHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          scope,
          targetRef: targetRef.trim() || null,
          periodDays: days,
          trigger,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Policy added");
      setName("");
      setTargetRef("");
      setPeriodDays("365");
      setOpen(false);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="mr-1 h-4 w-4" /> New retention policy
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="New retention policy"
        title="New retention policy"
        subtitle="DPDP §8(7) — set a retention period and an erasure trigger"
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
            <Button size="sm" onClick={create} disabled={busy || !name.trim()}>
              {busy ? "…" : "Add policy"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium">
            Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Marketing contacts — 1 year"
              className={cls}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Applies to
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as Scope)}
              className={cls}
            >
              {SCOPES.map((sc) => (
                <option key={sc} value={sc}>
                  {SCOPE_LABEL[sc]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Target (optional)
            <input
              value={targetRef}
              onChange={(e) => setTargetRef(e.target.value)}
              placeholder="category name / store id / purpose key (blank = org-wide)"
              className={cls}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Retention period (days)
            <input
              type="number"
              min={0}
              max={36500}
              value={periodDays}
              onChange={(e) => setPeriodDays(e.target.value)}
              className={cls}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Erasure trigger
            <select
              value={trigger}
              onChange={(e) => setTrigger(e.target.value as Trigger)}
              className={cls}
            >
              {TRIGGERS.map((t) => (
                <option key={t} value={t}>
                  {TRIGGER_LABEL[t]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Drawer>

      {policies.length === 0 ? (
        <p className="text-muted-foreground mt-4 text-sm">
          No retention policies yet. Add one to define how long a category, data
          store or consent purpose may be kept — and what triggers erasure.
        </p>
      ) : (
        <MasterDetail
          items={policies}
          getId={(p) => p.id}
          search={(p, q) =>
            `${p.name} ${p.targetRef ?? ""} ${SCOPE_LABEL[p.scope]}`
              .toLowerCase()
              .includes(q)
          }
          searchPlaceholder="Search policies"
          renderRow={(p, active) => (
            <span className="flex items-start gap-2">
              <span
                className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${p.legalHold ? "bg-warning" : "bg-success"}`}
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
                  {p.name}
                </span>
                <span className="text-muted-foreground block truncate text-xs">
                  {SCOPE_LABEL[p.scope]} · {p.periodDays}d ·{" "}
                  {TRIGGER_LABEL[p.trigger]}
                </span>
              </span>
            </span>
          )}
          renderDetail={(p) => (
            <RetentionDetail policy={p} onChanged={() => router.refresh()} />
          )}
        />
      )}
    </div>
  );
}

function RetentionDetail({
  policy: p,
  onChanged,
}: {
  policy: RetentionPolicyRow;
  onChanged: () => void;
}) {
  const [name, setName] = useState(p.name);
  const [scope, setScope] = useState<Scope>(p.scope);
  const [targetRef, setTargetRef] = useState(p.targetRef ?? "");
  const [periodDays, setPeriodDays] = useState(String(p.periodDays));
  const [trigger, setTrigger] = useState<Trigger>(p.trigger);
  const [legalHold, setLegalHold] = useState(p.legalHold);
  const [notes, setNotes] = useState(p.notes ?? "");
  const [busy, setBusy] = useState(false);

  async function save() {
    const days = parseInt(periodDays, 10);
    if (!Number.isFinite(days) || days < 0) {
      toast.error("Period must be 0–36500 days");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/retention?id=${p.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          name: name.trim(),
          scope,
          targetRef: targetRef.trim() || null,
          periodDays: days,
          trigger,
          legalHold,
          notes: notes.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Saved");
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Delete this retention policy?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/retention?id=${p.id}`, {
        method: "DELETE",
        credentials: "include",
        headers: csrfHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Deleted");
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="p-6">
      <div className="mb-4 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="truncate text-xl font-bold tracking-tight">
            {p.name}
          </h2>
          {p.legalHold && <StatusChip tone="risk">Legal hold</StatusChip>}
        </div>
        <p className="text-text-tertiary mt-0.5 truncate text-xs">
          {SCOPE_LABEL[p.scope]}
          {p.targetRef ? ` · ${p.targetRef}` : " · org-wide"} · added{" "}
          {p.createdAt}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-2">
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={cls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Applies to
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as Scope)}
            className={cls}
          >
            {SCOPES.map((sc) => (
              <option key={sc} value={sc}>
                {SCOPE_LABEL[sc]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Target
          <input
            value={targetRef}
            onChange={(e) => setTargetRef(e.target.value)}
            placeholder="blank = org-wide"
            className={cls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Retention period (days)
          <input
            type="number"
            min={0}
            max={36500}
            value={periodDays}
            onChange={(e) => setPeriodDays(e.target.value)}
            className={cls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Erasure trigger
          <select
            value={trigger}
            onChange={(e) => setTrigger(e.target.value as Trigger)}
            className={cls}
          >
            {TRIGGERS.map((t) => (
              <option key={t} value={t}>
                {TRIGGER_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-xs font-medium sm:col-span-2">
          <input
            type="checkbox"
            checked={legalHold}
            onChange={(e) => setLegalHold(e.target.checked)}
          />
          Legal hold (suspends erasure for this policy)
        </label>
      </div>

      <label className="mt-3 flex flex-col gap-1 text-xs font-medium">
        Notes
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className={cls}
        />
      </label>

      <div className="mt-4 flex items-center gap-2">
        <Button onClick={save} disabled={busy}>
          {busy ? "…" : "Save"}
        </Button>
        <Button onClick={remove} disabled={busy} variant="ghost">
          Delete
        </Button>
      </div>
    </div>
  );
}
