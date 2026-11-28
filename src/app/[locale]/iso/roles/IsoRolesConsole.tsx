"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, Badge, TableCard } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import { ISO_ROLE_AREAS, ISO_ROLE_STATUSES } from "@/lib/iso/roles";
import { csrfHeaders } from "@/lib/csrf";
import { Plus, Trash2, Check } from "lucide-react";

type Role = {
  id: string;
  roleTitle: string;
  assignee: string | null;
  responsibilities: string;
  authority: string | null;
  area: string;
  ensuresConformance: boolean;
  reportsPerformance: boolean;
  status: string;
  nextReviewDate: string | null;
  lastReviewedAt: string | null;
};

const STATUS_VARIANT: Record<string, "neutral" | "warning" | "success"> = {
  active: "success",
  vacant: "warning",
  retired: "neutral",
};

export function IsoRolesConsole({ roles }: { roles: Role[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [roleTitle, setRoleTitle] = useState("");
  const [assignee, setAssignee] = useState("");
  const [responsibilities, setResponsibilities] = useState("");
  const [authority, setAuthority] = useState("");
  const [area, setArea] = useState("governance");
  const [ensuresConformance, setEnsuresConformance] = useState(false);
  const [reportsPerformance, setReportsPerformance] = useState(false);
  const [nextReviewDate, setNextReviewDate] = useState("");

  async function create() {
    if (!roleTitle.trim() || !responsibilities.trim()) {
      setError("A role title and its responsibilities are both required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/roles", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          roleTitle,
          assignee: assignee || null,
          responsibilities,
          authority: authority || null,
          area,
          ensuresConformance,
          reportsPerformance,
          nextReviewDate: nextReviewDate || null,
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the role.");
        return;
      }
      setRoleTitle("");
      setAssignee("");
      setResponsibilities("");
      setAuthority("");
      setArea("governance");
      setEnsuresConformance(false);
      setReportsPerformance(false);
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
      const res = await fetch(`/api/iso/roles/${id}`, {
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
      const res = await fetch(`/api/iso/roles/${id}`, {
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
          <Plus className="mr-1 h-4 w-4" /> Add role
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Add ISMS role"
        title="Add ISMS role"
        subtitle="Clause 5.3 — a role relevant to the ISMS, its responsibilities & authority"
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
              {busy ? "Saving…" : "Add role"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Role title
            <Input
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="e.g. Chief Information Security Officer"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Assignee (person)
            <Input
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
              placeholder="e.g. A. Singh"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Responsibilities
            <textarea
              value={responsibilities}
              onChange={(e) => setResponsibilities(e.target.value)}
              placeholder="The ISMS responsibilities assigned to this role"
              rows={2}
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Authority (optional)
            <textarea
              value={authority}
              onChange={(e) => setAuthority(e.target.value)}
              placeholder="Delegated authorities / decision rights (e.g. approve the SoA)"
              rows={2}
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm font-medium">
            Area
            <select
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm capitalize"
            >
              {ISO_ROLE_AREAS.map((t) => (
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
          <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
            <input
              type="checkbox"
              checked={ensuresConformance}
              onChange={(e) => setEnsuresConformance(e.target.checked)}
            />
            Accountable for ensuring ISMS conformance (clause 5.3 a)
          </label>
          <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
            <input
              type="checkbox"
              checked={reportsPerformance}
              onChange={(e) => setReportsPerformance(e.target.checked)}
            />
            Reports ISMS performance to top management (clause 5.3 b)
          </label>
        </div>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {roles.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No roles yet. Record the roles relevant to the ISMS, who holds them,
          and their responsibilities &amp; authorities — and flag the two
          mandatory clause-5.3 duties (ensuring conformance and reporting
          performance to top management).
        </p>
      ) : (
        <TableCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Responsibilities</th>
                  <th className="px-4 py-3 font-semibold">Authority</th>
                  <th className="px-4 py-3 font-semibold">5.3 duties</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Next review</th>
                  <th className="px-4 py-3 font-semibold">Reviewed</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {roles.map((r) => (
                  <tr
                    key={r.id}
                    className="hover:bg-surface-muted/60 transition"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium">{r.roleTitle}</p>
                      <p className="text-muted-foreground text-xs">
                        <span className="capitalize">{r.area}</span>
                        {r.assignee ? (
                          ` · ${r.assignee}`
                        ) : (
                          <span className="text-danger"> · unassigned</span>
                        )}
                      </p>
                    </td>
                    <td className="text-muted-foreground max-w-xs px-4 py-3">
                      {r.responsibilities}
                    </td>
                    <td className="text-muted-foreground max-w-xs px-4 py-3">
                      {r.authority ? (
                        r.authority
                      ) : (
                        <span className="text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        {r.ensuresConformance && (
                          <Badge variant="default">5.3 a) conformance</Badge>
                        )}
                        {r.reportsPerformance && (
                          <Badge variant="default">5.3 b) performance</Badge>
                        )}
                        {!r.ensuresConformance && !r.reportsPerformance && (
                          <span className="text-muted-foreground text-xs">
                            —
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={r.status}
                        disabled={busy}
                        aria-label="Status"
                        onChange={(e) =>
                          patch(r.id, { status: e.target.value })
                        }
                        className={`border-border bg-card rounded-btn border px-2 py-1 text-xs capitalize ${
                          STATUS_VARIANT[r.status] === "success"
                            ? ""
                            : "text-warning"
                        }`}
                      >
                        {ISO_ROLE_STATUSES.map((s) => (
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
                        aria-label="Delete role"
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
