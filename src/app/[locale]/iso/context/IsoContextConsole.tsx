"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge, TableCard } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import {
  ISO_CONTEXT_KINDS,
  ISO_CONTEXT_CATEGORIES,
  ISO_CONTEXT_NATURES,
  ISO_CONTEXT_STATUSES,
} from "@/lib/iso/context";
import { csrfHeaders } from "@/lib/csrf";
import { Plus, Trash2, Check } from "lucide-react";

type Issue = {
  id: string;
  title: string;
  context: string;
  category: string;
  description: string;
  implication: string | null;
  nature: string;
  status: string;
  ownerRole: string | null;
  nextReviewDate: string | null;
  lastReviewedAt: string | null;
};

const NATURE_VARIANT: Record<
  string,
  "neutral" | "warning" | "danger" | "success"
> = {
  threat: "danger",
  opportunity: "success",
  both: "warning",
};

const CATEGORY_LABEL: Record<string, string> = {
  technological: "Technological",
  legal_regulatory: "Legal & regulatory",
  organisational: "Organisational",
  market: "Market",
  political: "Political",
  environmental: "Environmental",
  social: "Social",
  other: "Other",
};

export function IsoContextConsole({ issues }: { issues: Issue[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [context, setContext] = useState("external");
  const [category, setCategory] = useState("other");
  const [description, setDescription] = useState("");
  const [implication, setImplication] = useState("");
  const [nature, setNature] = useState("threat");
  const [ownerRole, setOwnerRole] = useState("");
  const [nextReviewDate, setNextReviewDate] = useState("");

  async function create() {
    if (!title.trim() || !description.trim()) {
      setError("An issue and its description are both required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/context", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          title,
          context,
          category,
          description,
          implication: implication || null,
          nature,
          ownerRole: ownerRole || null,
          nextReviewDate: nextReviewDate || null,
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the issue.");
        return;
      }
      setTitle("");
      setContext("external");
      setCategory("other");
      setDescription("");
      setImplication("");
      setNature("threat");
      setOwnerRole("");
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
      const res = await fetch(`/api/iso/context/${id}`, {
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
      const res = await fetch(`/api/iso/context/${id}`, {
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
          <Plus className="mr-1 h-4 w-4" /> Add issue
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Add context issue"
        title="Add context issue"
        subtitle="Clause 4.1 — an internal or external issue relevant to the ISMS"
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
              {busy ? "Saving…" : "Add issue"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Issue
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Migration of core systems to the cloud"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Context
            <select
              value={context}
              onChange={(e) => setContext(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm capitalize"
            >
              {ISO_CONTEXT_KINDS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm"
            >
              {ISO_CONTEXT_CATEGORIES.map((t) => (
                <option key={t} value={t}>
                  {CATEGORY_LABEL[t] ?? t}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            What is the issue?
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the internal/external issue and why it is relevant to the ISMS"
              rows={2}
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Implication for the ISMS (optional)
            <textarea
              value={implication}
              onChange={(e) => setImplication(e.target.value)}
              placeholder="How it affects the ISMS or its ability to achieve intended outcomes"
              rows={2}
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm font-medium">
            Nature
            <select
              value={nature}
              onChange={(e) => setNature(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm capitalize"
            >
              {ISO_CONTEXT_NATURES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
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

      {issues.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No context issues yet. Record the internal and external issues
          relevant to the ISMS — technology shifts, legal/regulatory change,
          market and organisational factors — and each one&apos;s implication
          (clause 4.1).
        </p>
      ) : (
        <TableCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Issue</th>
                  <th className="px-4 py-3 font-semibold">Description</th>
                  <th className="px-4 py-3 font-semibold">Implication</th>
                  <th className="px-4 py-3 font-semibold">Nature</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Next review</th>
                  <th className="px-4 py-3 font-semibold">Reviewed</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {issues.map((i) => (
                  <tr
                    key={i.id}
                    className="hover:bg-surface-muted/60 transition"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium">{i.title}</p>
                      <p className="text-muted-foreground text-xs">
                        <span className="capitalize">{i.context}</span>
                        {" · "}
                        {CATEGORY_LABEL[i.category] ?? i.category}
                        {i.ownerRole ? ` · ${i.ownerRole}` : ""}
                      </p>
                    </td>
                    <td className="text-muted-foreground max-w-xs px-4 py-3">
                      {i.description}
                    </td>
                    <td className="text-muted-foreground max-w-xs px-4 py-3">
                      {i.implication ? (
                        i.implication
                      ) : (
                        <span className="text-danger text-xs">
                          none recorded
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={NATURE_VARIANT[i.nature] ?? "neutral"}
                        className="capitalize"
                      >
                        {i.nature}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={i.status}
                        disabled={busy}
                        aria-label="Status"
                        onChange={(e) =>
                          patch(i.id, { status: e.target.value })
                        }
                        className="border-border bg-card rounded-btn border px-2 py-1 text-xs capitalize"
                      >
                        {ISO_CONTEXT_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="text-muted-foreground px-4 py-3 text-xs tabular-nums">
                      {i.nextReviewDate ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      {i.lastReviewedAt ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Badge variant="neutral">
                            <Check className="mr-0.5 inline h-3 w-3" />
                            {i.lastReviewedAt}
                          </Badge>
                          <button
                            type="button"
                            onClick={() => patch(i.id, { reviewed: false })}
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
                          onClick={() => patch(i.id, { reviewed: true })}
                          disabled={busy}
                        >
                          Mark reviewed
                        </Button>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => remove(i.id)}
                        disabled={busy}
                        className="text-danger inline-flex items-center gap-1 text-xs"
                        aria-label="Delete issue"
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
