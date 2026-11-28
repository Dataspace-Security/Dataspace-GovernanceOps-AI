"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge, TableCard } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import {
  ISO_COMMUNICATION_DIRECTIONS,
  ISO_COMMUNICATION_CADENCES,
  ISO_COMMUNICATION_STATUSES,
} from "@/lib/iso/communication";
import { csrfHeaders } from "@/lib/csrf";
import { Plus, Trash2, Check } from "lucide-react";

type Communication = {
  id: string;
  topic: string;
  direction: string;
  audience: string | null;
  channel: string | null;
  cadence: string;
  ownerRole: string | null;
  lastCommunicatedAt: string | null;
  controlCodes: string[];
  status: string;
  freshness: "current" | "overdue" | "never";
};

const freshnessBadge: Record<string, "neutral" | "warning" | "danger"> = {
  current: "neutral",
  overdue: "danger",
  never: "warning",
};

export function IsoCommunicationConsole({
  communications,
}: {
  communications: Communication[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [topic, setTopic] = useState("");
  const [direction, setDirection] = useState("internal");
  const [audience, setAudience] = useState("");
  const [channel, setChannel] = useState("");
  const [cadence, setCadence] = useState("quarterly");
  const [ownerRole, setOwnerRole] = useState("");
  const [controlCodes, setControlCodes] = useState("");

  async function create() {
    if (!topic.trim()) {
      setError("A communication topic is required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/communication", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          topic,
          direction,
          audience: audience || null,
          channel: channel || null,
          cadence,
          ownerRole: ownerRole || null,
          controlCodes: controlCodes
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the communication.");
        return;
      }
      setTopic("");
      setDirection("internal");
      setAudience("");
      setChannel("");
      setCadence("quarterly");
      setOwnerRole("");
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
      const res = await fetch(`/api/iso/communication/${id}`, {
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
      const res = await fetch(`/api/iso/communication/${id}`, {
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
          <Plus className="mr-1 h-4 w-4" /> Add communication
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Add communication"
        title="Add communication"
        subtitle="Clause 7.4 — plan internal & external ISMS communication"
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
              {busy ? "Saving…" : "Add communication"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Topic
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Security awareness bulletin"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Direction
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm"
            >
              {ISO_COMMUNICATION_DIRECTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Cadence
            <select
              value={cadence}
              onChange={(e) => setCadence(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm"
            >
              {ISO_COMMUNICATION_CADENCES.map((c) => (
                <option key={c} value={c}>
                  {c.replace("_", " ")}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Audience (with whom)
            <Input
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="e.g. All staff"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Channel (how)
            <Input
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              placeholder="e.g. Intranet, email"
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
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {communications.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No communications planned yet. Record the internal and external ISMS
          communications your organisation performs.
        </p>
      ) : (
        <TableCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Topic</th>
                  <th className="px-4 py-3 font-semibold">Direction</th>
                  <th className="px-4 py-3 font-semibold">
                    Audience / channel
                  </th>
                  <th className="px-4 py-3 font-semibold">Cadence</th>
                  <th className="px-4 py-3 font-semibold">Last / freshness</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {communications.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-surface-muted/60 transition"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium">{c.topic}</p>
                      {c.controlCodes.length > 0 && (
                        <p className="text-muted-foreground font-mono text-xs">
                          {c.controlCodes.join(", ")}
                        </p>
                      )}
                    </td>
                    <td className="text-muted-foreground px-4 py-3 capitalize">
                      {c.direction}
                    </td>
                    <td className="text-muted-foreground px-4 py-3">
                      {c.audience ?? "—"}
                      {c.channel ? (
                        <span className="block text-xs">via {c.channel}</span>
                      ) : null}
                    </td>
                    <td className="text-muted-foreground px-4 py-3 capitalize">
                      {c.cadence.replace("_", " ")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={freshnessBadge[c.freshness] ?? "neutral"}
                        >
                          {c.freshness}
                        </Badge>
                        {c.lastCommunicatedAt && (
                          <span className="text-muted-foreground text-xs tabular-nums">
                            {c.lastCommunicatedAt}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => patch(c.id, { communicated: true })}
                          disabled={busy}
                        >
                          <Check className="mr-0.5 h-3 w-3" /> Log
                        </Button>
                        {c.lastCommunicatedAt && (
                          <button
                            type="button"
                            onClick={() => patch(c.id, { communicated: false })}
                            disabled={busy}
                            className="text-muted-foreground text-xs underline"
                          >
                            clear
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={c.status}
                        disabled={busy}
                        aria-label="Status"
                        onChange={(e) =>
                          patch(c.id, { status: e.target.value })
                        }
                        className="border-border bg-card rounded-btn border px-2 py-1 text-xs"
                      >
                        {ISO_COMMUNICATION_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => remove(c.id)}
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
