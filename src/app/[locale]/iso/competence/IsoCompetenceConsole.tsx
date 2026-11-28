"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge, TableCard } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import {
  ISO_COMPETENCE_STATUSES,
  ISO_COMPETENCE_EVIDENCE_TYPES,
} from "@/lib/iso/competence";
import { csrfHeaders } from "@/lib/csrf";
import { Plus, Trash2, Check } from "lucide-react";

type Competence = {
  id: string;
  roleTitle: string;
  personName: string | null;
  requiredCompetence: string;
  evidenceType: string;
  evidenceRef: string | null;
  status: string;
  acquiredAt: string | null;
  nextReviewDate: string | null;
  controlCodes: string[];
  lastReviewedAt: string | null;
};

export function IsoCompetenceConsole({
  competences,
}: {
  competences: Competence[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [roleTitle, setRoleTitle] = useState("");
  const [personName, setPersonName] = useState("");
  const [requiredCompetence, setRequiredCompetence] = useState("");
  const [evidenceType, setEvidenceType] = useState("training");
  const [evidenceRef, setEvidenceRef] = useState("");
  const [nextReviewDate, setNextReviewDate] = useState("");
  const [controlCodes, setControlCodes] = useState("");

  async function create() {
    if (!roleTitle.trim() || !requiredCompetence.trim()) {
      setError("A role and the required competence are both required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/competence", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          roleTitle,
          personName: personName || null,
          requiredCompetence,
          evidenceType,
          evidenceRef: evidenceRef || null,
          nextReviewDate: nextReviewDate || null,
          controlCodes: controlCodes
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the competence requirement.");
        return;
      }
      setRoleTitle("");
      setPersonName("");
      setRequiredCompetence("");
      setEvidenceType("training");
      setEvidenceRef("");
      setNextReviewDate("");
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
      const res = await fetch(`/api/iso/competence/${id}`, {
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
      const res = await fetch(`/api/iso/competence/${id}`, {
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
          <Plus className="mr-1 h-4 w-4" /> Add requirement
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Add competence requirement"
        title="Add competence requirement"
        subtitle="Clause 7.2 — competence for security-relevant roles"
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
          <label className="text-sm font-medium">
            Role / function
            <Input
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="e.g. ISMS Manager"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Person (optional)
            <Input
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              placeholder="e.g. Asha Rao"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Required competence
            <textarea
              value={requiredCompetence}
              onChange={(e) => setRequiredCompetence(e.target.value)}
              placeholder="Knowledge / skills / experience needed for this role"
              rows={2}
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm font-medium">
            Evidence type
            <select
              value={evidenceType}
              onChange={(e) => setEvidenceType(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm"
            >
              {ISO_COMPETENCE_EVIDENCE_TYPES.map((t) => (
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
          <label className="text-sm font-medium sm:col-span-2">
            Evidence reference (certificate, training record…)
            <Input
              value={evidenceRef}
              onChange={(e) => setEvidenceRef(e.target.value)}
              placeholder="e.g. ISO 27001 Lead Auditor cert #LA-2025-014"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Annex A controls (comma-separated, optional)
            <Input
              value={controlCodes}
              onChange={(e) => setControlCodes(e.target.value)}
              placeholder="A.6.3, A.5.4"
              className="mt-1"
            />
          </label>
        </div>
        <p className="text-muted-foreground mt-2 text-xs">
          Retaining an evidence reference satisfies the clause 7.2(d)
          documented-information requirement.
        </p>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {competences.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No competence requirements yet. Record the competence each
          security-relevant role needs and the evidence that it has been
          acquired.
        </p>
      ) : (
        <TableCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Role / person</th>
                  <th className="px-4 py-3 font-semibold">
                    Required competence
                  </th>
                  <th className="px-4 py-3 font-semibold">Evidence</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Next review</th>
                  <th className="px-4 py-3 font-semibold">Reviewed</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {competences.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-surface-muted/60 transition"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium">{c.roleTitle}</p>
                      {c.personName && (
                        <p className="text-muted-foreground text-xs">
                          {c.personName}
                        </p>
                      )}
                      {c.controlCodes.length > 0 && (
                        <p className="text-muted-foreground font-mono text-xs">
                          {c.controlCodes.join(", ")}
                        </p>
                      )}
                    </td>
                    <td className="text-muted-foreground max-w-xs px-4 py-3">
                      {c.requiredCompetence}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-muted-foreground block text-xs capitalize">
                        {c.evidenceType}
                      </span>
                      <Input
                        defaultValue={c.evidenceRef ?? ""}
                        aria-label="Evidence reference"
                        placeholder="—"
                        disabled={busy}
                        onBlur={(e) => {
                          const v = e.target.value.trim();
                          if (v !== (c.evidenceRef ?? "")) {
                            patch(c.id, { evidenceRef: v || null });
                          }
                        }}
                        className="mt-1 w-48"
                      />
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
                        {ISO_COMPETENCE_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s.replace("_", " ")}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="text-muted-foreground px-4 py-3 text-xs tabular-nums">
                      {c.nextReviewDate ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      {c.lastReviewedAt ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Badge variant="neutral">
                            <Check className="mr-0.5 inline h-3 w-3" />
                            {c.lastReviewedAt}
                          </Badge>
                          <button
                            type="button"
                            onClick={() => patch(c.id, { reviewed: false })}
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
                          onClick={() => patch(c.id, { reviewed: true })}
                          disabled={busy}
                        >
                          Mark reviewed
                        </Button>
                      )}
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
