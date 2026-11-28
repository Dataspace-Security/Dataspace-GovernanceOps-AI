"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge, TableCard } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import { ISO_LEGAL_TYPES, ISO_LEGAL_STATUSES } from "@/lib/iso/legal";
import { csrfHeaders } from "@/lib/csrf";
import { Plus, Trash2, Check } from "lucide-react";

type Requirement = {
  id: string;
  title: string;
  requirementType: string;
  jurisdiction: string | null;
  reference: string | null;
  obligationSummary: string;
  howAddressed: string | null;
  ownerRole: string | null;
  status: string;
  controlCodes: string[];
  nextReviewDate: string | null;
  lastReviewedAt: string | null;
};

const STATUS_VARIANT: Record<
  string,
  "neutral" | "warning" | "success" | "danger"
> = {
  identified: "neutral",
  assessed: "warning",
  addressed: "success",
  gap: "danger",
};

export function IsoLegalConsole({
  requirements,
}: {
  requirements: Requirement[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [requirementType, setRequirementType] = useState("statutory");
  const [jurisdiction, setJurisdiction] = useState("");
  const [reference, setReference] = useState("");
  const [obligationSummary, setObligationSummary] = useState("");
  const [howAddressed, setHowAddressed] = useState("");
  const [ownerRole, setOwnerRole] = useState("");
  const [nextReviewDate, setNextReviewDate] = useState("");
  const [controlCodes, setControlCodes] = useState("");

  async function create() {
    if (!title.trim() || !obligationSummary.trim()) {
      setError("A requirement and what it obliges are both required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/legal", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          title,
          requirementType,
          jurisdiction: jurisdiction || null,
          reference: reference || null,
          obligationSummary,
          howAddressed: howAddressed || null,
          ownerRole: ownerRole || null,
          nextReviewDate: nextReviewDate || null,
          controlCodes: controlCodes
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the requirement.");
        return;
      }
      setTitle("");
      setRequirementType("statutory");
      setJurisdiction("");
      setReference("");
      setObligationSummary("");
      setHowAddressed("");
      setOwnerRole("");
      setNextReviewDate("");
      setControlCodes("");
      setOpen(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function patch(id: string, data: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/legal/${id}`, {
        method: "PATCH",
        headers: { ...csrfHeaders(), "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/legal/${id}`, {
        method: "DELETE",
        headers: { ...csrfHeaders() },
      });
      if (res.ok) router.refresh();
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
          <Plus className="mr-1 h-4 w-4" /> Add requirement
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Add legal requirement"
        title="Add legal / regulatory requirement"
        subtitle="Annex A 5.31 — a law, regulation or contract relevant to information security"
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
              {busy ? "Saving…" : "Add requirement"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Requirement
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. DPDP Act 2023"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Type
            <select
              value={requirementType}
              onChange={(e) => setRequirementType(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm capitalize"
            >
              {ISO_LEGAL_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Jurisdiction (optional)
            <Input
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
              placeholder="e.g. India"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            What it obliges (information security)
            <textarea
              value={obligationSummary}
              onChange={(e) => setObligationSummary(e.target.value)}
              placeholder="The information-security obligation this requirement places on us"
              rows={2}
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Our approach to meet it (optional)
            <textarea
              value={howAddressed}
              onChange={(e) => setHowAddressed(e.target.value)}
              placeholder="How the ISMS meets this — policies, controls, contractual safeguards…"
              rows={2}
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm font-medium">
            Owner (role)
            <Input
              value={ownerRole}
              onChange={(e) => setOwnerRole(e.target.value)}
              placeholder="e.g. DPO / Legal"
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
          <label className="text-sm font-medium">
            Reference (optional)
            <Input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Section / clause / URL"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Annex A controls (comma-separated)
            <Input
              value={controlCodes}
              onChange={(e) => setControlCodes(e.target.value)}
              placeholder="A.5.31, A.5.34"
              className="mt-1"
            />
          </label>
        </div>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {requirements.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No requirements yet. Record the laws, regulations and contracts
          relevant to information security and how the ISMS meets each (Annex A
          5.31).
        </p>
      ) : (
        <TableCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Requirement</th>
                  <th className="px-4 py-3 font-semibold">Obligation</th>
                  <th className="px-4 py-3 font-semibold">Approach</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Next review</th>
                  <th className="px-4 py-3 font-semibold">Reviewed</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {requirements.map((r) => (
                  <tr
                    key={r.id}
                    className="hover:bg-surface-muted/60 transition"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium">{r.title}</p>
                      <p className="text-muted-foreground text-xs">
                        <span className="capitalize">{r.requirementType}</span>
                        {r.jurisdiction ? ` · ${r.jurisdiction}` : ""}
                        {r.ownerRole ? ` · ${r.ownerRole}` : ""}
                      </p>
                      {r.controlCodes.length > 0 && (
                        <p className="text-muted-foreground font-mono text-xs">
                          {r.controlCodes.join(", ")}
                        </p>
                      )}
                    </td>
                    <td className="text-muted-foreground max-w-xs px-4 py-3">
                      {r.obligationSummary}
                    </td>
                    <td className="text-muted-foreground max-w-xs px-4 py-3">
                      {r.howAddressed ? (
                        r.howAddressed
                      ) : (
                        <span className="text-danger text-xs">
                          none recorded
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={STATUS_VARIANT[r.status] ?? "neutral"}
                        className="mb-1 capitalize"
                      >
                        {r.status}
                      </Badge>
                      <select
                        value={r.status}
                        disabled={busy}
                        aria-label="Status"
                        onChange={(e) =>
                          patch(r.id, { status: e.target.value })
                        }
                        className="border-border bg-card rounded-btn block border px-2 py-1 text-xs capitalize"
                      >
                        {ISO_LEGAL_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="text-muted-foreground px-4 py-3 text-xs tabular-nums">
                      {r.nextReviewDate ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      {r.lastReviewedAt ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Badge variant="neutral">
                            <Check className="mr-0.5 inline h-3 w-3" />
                            {r.lastReviewedAt}
                          </Badge>
                          <button
                            type="button"
                            onClick={() => patch(r.id, { reviewed: false })}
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
                          onClick={() => patch(r.id, { reviewed: true })}
                          disabled={busy}
                        >
                          Mark reviewed
                        </Button>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => remove(r.id)}
                        disabled={busy}
                        className="text-danger inline-flex items-center gap-1 text-xs"
                        aria-label="Delete requirement"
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
