"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge, TableCard } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import {
  ISO_PARTY_CATEGORIES,
  ISO_PARTY_INFLUENCES,
  ISO_PARTY_STATUSES,
} from "@/lib/iso/parties";
import { csrfHeaders } from "@/lib/csrf";
import { Plus, Trash2, Check } from "lucide-react";

type Party = {
  id: string;
  name: string;
  category: string;
  needs: string;
  howAddressed: string | null;
  ownerRole: string | null;
  influence: string;
  status: string;
  nextReviewDate: string | null;
  lastReviewedAt: string | null;
};

const INFLUENCE_VARIANT: Record<string, "neutral" | "warning" | "danger"> = {
  low: "neutral",
  medium: "warning",
  high: "danger",
};

export function IsoPartiesConsole({ parties }: { parties: Party[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("external");
  const [needs, setNeeds] = useState("");
  const [howAddressed, setHowAddressed] = useState("");
  const [ownerRole, setOwnerRole] = useState("");
  const [influence, setInfluence] = useState("medium");
  const [nextReviewDate, setNextReviewDate] = useState("");

  async function create() {
    if (!name.trim() || !needs.trim()) {
      setError("A party and its requirements are both required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/parties", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          name,
          category,
          needs,
          howAddressed: howAddressed || null,
          ownerRole: ownerRole || null,
          influence,
          nextReviewDate: nextReviewDate || null,
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the interested party.");
        return;
      }
      setName("");
      setCategory("external");
      setNeeds("");
      setHowAddressed("");
      setOwnerRole("");
      setInfluence("medium");
      setNextReviewDate("");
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
      const res = await fetch(`/api/iso/parties/${id}`, {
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
      const res = await fetch(`/api/iso/parties/${id}`, {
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
          <Plus className="mr-1 h-4 w-4" /> Add party
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Add interested party"
        title="Add interested party"
        subtitle="Clause 4.2 — a party relevant to the ISMS and its requirements"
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
              {busy ? "Saving…" : "Add party"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Party
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Customers"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm capitalize"
            >
              {ISO_PARTY_CATEGORIES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Their requirements / expectations
            <textarea
              value={needs}
              onChange={(e) => setNeeds(e.target.value)}
              placeholder="What this party expects of our information security"
              rows={2}
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            How the ISMS addresses it (optional)
            <textarea
              value={howAddressed}
              onChange={(e) => setHowAddressed(e.target.value)}
              placeholder="How these requirements are met / fed into the ISMS scope"
              rows={2}
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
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
            Influence
            <select
              value={influence}
              onChange={(e) => setInfluence(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm capitalize"
            >
              {ISO_PARTY_INFLUENCES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Next review date
            <Input
              type="date"
              value={nextReviewDate}
              onChange={(e) => setNextReviewDate(e.target.value)}
              className="mt-1"
            />
          </label>
        </div>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {parties.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No interested parties yet. Record the stakeholders relevant to the
          ISMS (customers, regulators, employees, suppliers…) and the
          information-security requirements each places on you (clause 4.2).
        </p>
      ) : (
        <TableCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Party</th>
                  <th className="px-4 py-3 font-semibold">Requirements</th>
                  <th className="px-4 py-3 font-semibold">Approach</th>
                  <th className="px-4 py-3 font-semibold">Influence</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Next review</th>
                  <th className="px-4 py-3 font-semibold">Reviewed</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {parties.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-surface-muted/60 transition"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium">{p.name}</p>
                      <p className="text-muted-foreground text-xs capitalize">
                        {p.category}
                        {p.ownerRole ? ` · ${p.ownerRole}` : ""}
                      </p>
                    </td>
                    <td className="text-muted-foreground max-w-xs px-4 py-3">
                      {p.needs}
                    </td>
                    <td className="text-muted-foreground max-w-xs px-4 py-3">
                      {p.howAddressed ? (
                        p.howAddressed
                      ) : (
                        <span className="text-danger text-xs">
                          none recorded
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={INFLUENCE_VARIANT[p.influence] ?? "neutral"}
                        className="capitalize"
                      >
                        {p.influence}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={p.status}
                        disabled={busy}
                        aria-label="Status"
                        onChange={(e) =>
                          patch(p.id, { status: e.target.value })
                        }
                        className="border-border bg-card rounded-btn border px-2 py-1 text-xs capitalize"
                      >
                        {ISO_PARTY_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="text-muted-foreground px-4 py-3 text-xs tabular-nums">
                      {p.nextReviewDate ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      {p.lastReviewedAt ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Badge variant="neutral">
                            <Check className="mr-0.5 inline h-3 w-3" />
                            {p.lastReviewedAt}
                          </Badge>
                          <button
                            type="button"
                            onClick={() => patch(p.id, { reviewed: false })}
                            disabled={busy}
                            className="text-muted-foreground text-xs underline"
                          >
                            clear
                          </button>
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => patch(p.id, { reviewed: true })}
                          disabled={busy}
                        >
                          Mark reviewed
                        </Button>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => remove(p.id)}
                        disabled={busy}
                        className="text-danger inline-flex items-center gap-1 text-xs"
                        aria-label="Delete party"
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
