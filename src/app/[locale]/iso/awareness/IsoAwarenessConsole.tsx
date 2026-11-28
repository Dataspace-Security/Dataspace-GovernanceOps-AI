"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge, TableCard } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import {
  ISO_AWARENESS_CADENCES,
  ISO_AWARENESS_STATUSES,
} from "@/lib/iso/awareness";
import { csrfHeaders } from "@/lib/csrf";
import { Plus, Trash2, Check } from "lucide-react";

type Activity = {
  id: string;
  topic: string;
  audience: string | null;
  method: string | null;
  cadence: string;
  coversPolicy: boolean;
  coversContribution: boolean;
  coversImplications: boolean;
  audienceSize: number | null;
  completedCount: number | null;
  ownerRole: string | null;
  lastDeliveredAt: string | null;
  controlCodes: string[];
  status: string;
  freshness: "current" | "overdue" | "never";
  completion: number | null;
};

const freshnessBadge: Record<string, "neutral" | "warning" | "danger"> = {
  current: "neutral",
  overdue: "danger",
  never: "warning",
};

export function IsoAwarenessConsole({
  activities,
}: {
  activities: Activity[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [topic, setTopic] = useState("");
  const [audience, setAudience] = useState("");
  const [method, setMethod] = useState("");
  const [cadence, setCadence] = useState("annual");
  const [ownerRole, setOwnerRole] = useState("");
  const [audienceSize, setAudienceSize] = useState("");
  const [coversPolicy, setCoversPolicy] = useState(false);
  const [coversContribution, setCoversContribution] = useState(false);
  const [coversImplications, setCoversImplications] = useState(false);
  const [controlCodes, setControlCodes] = useState("");

  const intOrNull = (s: string) => {
    const t = s.trim();
    if (t === "") return null;
    const n = Number(t);
    return Number.isInteger(n) && n >= 0 ? n : null;
  };

  async function create() {
    if (!topic.trim()) {
      setError("An activity topic is required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/awareness", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          topic,
          audience: audience || null,
          method: method || null,
          cadence,
          ownerRole: ownerRole || null,
          audienceSize: intOrNull(audienceSize),
          coversPolicy,
          coversContribution,
          coversImplications,
          controlCodes: controlCodes
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the activity.");
        return;
      }
      setTopic("");
      setAudience("");
      setMethod("");
      setCadence("annual");
      setOwnerRole("");
      setAudienceSize("");
      setCoversPolicy(false);
      setCoversContribution(false);
      setCoversImplications(false);
      setControlCodes("");
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function patch(id: string, data: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/awareness/${id}`, {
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

  async function remove(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/awareness/${id}`, {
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
    <div>
      <div className="mb-3 flex justify-end">
        <Button
          size="sm"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          <Plus className="mr-1 h-4 w-4" /> Add activity
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Add awareness activity"
        title="Add awareness activity"
        subtitle="Clause 7.3 — awareness training, briefings & campaigns"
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
              {busy ? "Saving…" : "Add activity"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Activity
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Annual security awareness training"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Audience
            <Input
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="e.g. All staff"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Method
            <Input
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              placeholder="e.g. e-learning, briefing"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Cadence
            <select
              value={cadence}
              onChange={(e) => setCadence(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm"
            >
              {ISO_AWARENESS_CADENCES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Audience size
            <Input
              type="number"
              value={audienceSize}
              onChange={(e) => setAudienceSize(e.target.value)}
              placeholder="e.g. 250"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Owner (role)
            <Input
              value={ownerRole}
              onChange={(e) => setOwnerRole(e.target.value)}
              placeholder="e.g. CISO"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Annex A controls (comma-separated)
            <Input
              value={controlCodes}
              onChange={(e) => setControlCodes(e.target.value)}
              placeholder="A.6.3"
              className="mt-1"
            />
          </label>
        </div>
        <fieldset className="mt-3">
          <legend className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
            Clause 7.3 topics covered
          </legend>
          <div className="mt-2 flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={coversPolicy}
                onChange={(e) => setCoversPolicy(e.target.checked)}
              />
              a) Information security policy
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={coversContribution}
                onChange={(e) => setCoversContribution(e.target.checked)}
              />
              b) Contribution to the ISMS
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={coversImplications}
                onChange={(e) => setCoversImplications(e.target.checked)}
              />
              c) Implications of non-conformance
            </label>
          </div>
        </fieldset>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {activities.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No awareness activities yet. Record the training, briefings and
          campaigns that keep your people aware of the ISMS.
        </p>
      ) : (
        <TableCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Activity</th>
                  <th className="px-4 py-3 font-semibold">7.3 topics</th>
                  <th className="px-4 py-3 font-semibold">Audience</th>
                  <th className="px-4 py-3 font-semibold">Cadence</th>
                  <th className="px-4 py-3 font-semibold">Completion</th>
                  <th className="px-4 py-3 font-semibold">Last / freshness</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {activities.map((a) => (
                  <tr
                    key={a.id}
                    className="hover:bg-surface-muted/60 transition"
                  >
                    <td className="px-3 py-2">
                      <p className="font-medium">{a.topic}</p>
                      {a.method && (
                        <p className="text-muted-foreground text-xs">
                          {a.method}
                        </p>
                      )}
                      {a.controlCodes.length > 0 && (
                        <p className="text-muted-foreground font-mono text-xs">
                          {a.controlCodes.join(", ")}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <span className="flex gap-1">
                        <TopicTag on={a.coversPolicy} label="a" />
                        <TopicTag on={a.coversContribution} label="b" />
                        <TopicTag on={a.coversImplications} label="c" />
                      </span>
                    </td>
                    <td className="text-muted-foreground px-3 py-2">
                      {a.audience ?? "—"}
                      {a.audienceSize != null && (
                        <span className="block text-xs">
                          {a.audienceSize} ppl
                        </span>
                      )}
                    </td>
                    <td className="text-muted-foreground px-3 py-2 capitalize">
                      {a.cadence}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          defaultValue={a.completedCount ?? ""}
                          aria-label="Completed count"
                          disabled={busy}
                          onBlur={(e) => {
                            const v = e.target.value.trim();
                            const n = v === "" ? null : Number(v);
                            if (
                              (n === null && a.completedCount !== null) ||
                              (n !== null &&
                                Number.isInteger(n) &&
                                n >= 0 &&
                                n !== a.completedCount)
                            ) {
                              patch(a.id, { completedCount: n });
                            }
                          }}
                          className="w-20"
                        />
                        <span className="text-muted-foreground text-xs tabular-nums">
                          {a.completion == null ? "—" : `${a.completion}%`}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={freshnessBadge[a.freshness] ?? "neutral"}
                        >
                          {a.freshness}
                        </Badge>
                        {a.lastDeliveredAt && (
                          <span className="text-muted-foreground text-xs tabular-nums">
                            {a.lastDeliveredAt}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => patch(a.id, { delivered: true })}
                          disabled={busy}
                        >
                          <Check className="mr-0.5 h-3 w-3" /> Deliver
                        </Button>
                        {a.lastDeliveredAt && (
                          <button
                            type="button"
                            onClick={() => patch(a.id, { delivered: false })}
                            disabled={busy}
                            className="text-muted-foreground text-xs underline"
                          >
                            clear
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <select
                        value={a.status}
                        disabled={busy}
                        aria-label="Status"
                        onChange={(e) =>
                          patch(a.id, { status: e.target.value })
                        }
                        className="border-border bg-card rounded-btn border px-2 py-1 text-xs"
                      >
                        {ISO_AWARENESS_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => remove(a.id)}
                        disabled={busy}
                        className="text-danger inline-flex items-center gap-1 text-xs"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TableCard>
      )}
    </div>
  );
}

function TopicTag({ on, label }: { on: boolean; label: string }) {
  return (
    <span
      className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold ${
        on ? "bg-success/15 text-success" : "bg-border text-text-tertiary"
      }`}
      title={
        label === "a"
          ? "Information security policy"
          : label === "b"
            ? "Contribution to the ISMS"
            : "Implications of non-conformance"
      }
    >
      {label}
    </span>
  );
}
