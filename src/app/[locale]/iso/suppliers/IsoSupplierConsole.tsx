"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, TableCard } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import {
  SUPPLIER_TIERS,
  SUPPLIER_DATA_ACCESS,
  SUPPLIER_CADENCES,
  SUPPLIER_STATUSES,
  tierLabel,
  isSupplierReviewOverdue,
} from "@/lib/iso/suppliers";
import { csrfHeaders } from "@/lib/csrf";
import { Plus, Trash2, Check, AlertTriangle } from "lucide-react";

type Supplier = {
  id: string;
  name: string;
  service: string | null;
  tier: string;
  dataAccess: string;
  ownerRole: string | null;
  agreementInPlace: boolean;
  lastReviewedAt: string | Date | null;
  reviewCadence: string;
  controlCodes: string[];
  status: string;
  notes: string | null;
};

const TIER_BADGE: Record<string, string> = {
  critical: "bg-danger-bg text-danger",
  high: "bg-warning-bg text-warning",
  medium: "bg-surface-muted text-muted-foreground",
  low: "bg-surface-muted text-muted-foreground",
};

const fmtDate = (d: string | Date | null) =>
  d ? new Date(d).toISOString().slice(0, 10) : "Never";

export function IsoSupplierConsole({ suppliers }: { suppliers: Supplier[] }) {
  const router = useRouter();
  const now = new Date();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [service, setService] = useState("");
  const [tier, setTier] = useState("medium");
  const [dataAccess, setDataAccess] = useState("none");
  const [ownerRole, setOwnerRole] = useState("");
  const [reviewCadence, setReviewCadence] = useState("annual");
  const [agreementInPlace, setAgreementInPlace] = useState(false);
  const [controlCodes, setControlCodes] = useState("");
  const [notes, setNotes] = useState("");

  async function create() {
    if (!name.trim()) {
      setError("A supplier name is required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/suppliers", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          name,
          service: service || null,
          tier,
          dataAccess,
          ownerRole: ownerRole || null,
          agreementInPlace,
          reviewCadence,
          notes: notes || null,
          controlCodes: controlCodes
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the supplier.");
        return;
      }
      setName("");
      setService("");
      setTier("medium");
      setDataAccess("none");
      setOwnerRole("");
      setReviewCadence("annual");
      setAgreementInPlace(false);
      setControlCodes("");
      setNotes("");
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
      const res = await fetch(`/api/iso/suppliers/${id}`, {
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
      const res = await fetch(`/api/iso/suppliers/${id}`, {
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
          <Plus className="mr-1 h-4 w-4" /> Add supplier
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Add supplier"
        title="Add supplier"
        subtitle="Annex A 5.19 — a supplier or ICT supply-chain party, its criticality, the data it accesses and the review cadence"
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
              {busy ? "Saving…" : "Add supplier"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Supplier
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Acme Cloud Hosting"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Service provided
            <Input
              value={service}
              onChange={(e) => setService(e.target.value)}
              placeholder="e.g. Production infrastructure (IaaS)"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Criticality
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm capitalize"
            >
              {SUPPLIER_TIERS.map((t) => (
                <option key={t} value={t}>
                  {tierLabel(t)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Data accessed
            <select
              value={dataAccess}
              onChange={(e) => setDataAccess(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm capitalize"
            >
              {SUPPLIER_DATA_ACCESS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Relationship owner
            <Input
              value={ownerRole}
              onChange={(e) => setOwnerRole(e.target.value)}
              placeholder="e.g. Head of IT"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Review cadence
            <select
              value={reviewCadence}
              onChange={(e) => setReviewCadence(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm capitalize"
            >
              {SUPPLIER_CADENCES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
            <input
              type="checkbox"
              checked={agreementInPlace}
              onChange={(e) => setAgreementInPlace(e.target.checked)}
              className="h-4 w-4"
            />
            Security addressed in the supplier agreement (5.20)
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Annex A controls (comma-separated)
            <Input
              value={controlCodes}
              onChange={(e) => setControlCodes(e.target.value)}
              placeholder="A.5.19, A.5.21, A.5.23"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Notes (optional)
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Scope of the relationship and any risk notes"
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
            />
          </label>
        </div>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {suppliers.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No suppliers recorded yet. Build the register of suppliers and the ICT
          supply chain your ISMS depends on (Annex A 5.19).
        </p>
      ) : (
        <TableCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Supplier</th>
                  <th className="px-4 py-3 font-semibold">Criticality</th>
                  <th className="px-4 py-3 font-semibold">Data</th>
                  <th className="px-4 py-3 font-semibold">Owner</th>
                  <th className="px-4 py-3 font-semibold">Agreement</th>
                  <th className="px-4 py-3 font-semibold">Review</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {suppliers.map((s) => {
                  const overdue = isSupplierReviewOverdue(
                    {
                      tier: s.tier,
                      dataAccess: s.dataAccess,
                      agreementInPlace: s.agreementInPlace,
                      lastReviewedAt: s.lastReviewedAt
                        ? new Date(s.lastReviewedAt)
                        : null,
                      reviewCadence: s.reviewCadence,
                      status: s.status,
                    },
                    now,
                  );
                  return (
                    <tr
                      key={s.id}
                      className="hover:bg-surface-muted/60 align-top transition"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium">{s.name}</p>
                        {s.service && (
                          <p className="text-muted-foreground text-xs">
                            {s.service}
                          </p>
                        )}
                        {s.controlCodes.length > 0 && (
                          <p className="text-muted-foreground font-mono text-xs">
                            {s.controlCodes.join(", ")}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={s.tier}
                          disabled={busy}
                          aria-label="Criticality"
                          onChange={(e) =>
                            patch(s.id, { tier: e.target.value })
                          }
                          className={`rounded-full border-0 px-2 py-1 text-xs font-medium capitalize ${
                            TIER_BADGE[s.tier] ??
                            "bg-surface-muted text-muted-foreground"
                          }`}
                        >
                          {SUPPLIER_TIERS.map((t) => (
                            <option key={t} value={t}>
                              {tierLabel(t)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={s.dataAccess}
                          disabled={busy}
                          aria-label="Data accessed"
                          onChange={(e) =>
                            patch(s.id, { dataAccess: e.target.value })
                          }
                          className="border-border bg-card rounded-btn border px-2 py-1 text-xs capitalize"
                        >
                          {SUPPLIER_DATA_ACCESS.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <Input
                          defaultValue={s.ownerRole ?? ""}
                          aria-label="Owner"
                          placeholder="—"
                          disabled={busy}
                          onBlur={(e) => {
                            const v = e.target.value.trim();
                            if (v !== (s.ownerRole ?? "")) {
                              patch(s.id, { ownerRole: v || null });
                            }
                          }}
                          className="w-36"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={busy}
                          aria-label="Toggle agreement"
                          onClick={() =>
                            patch(s.id, {
                              agreementInPlace: !s.agreementInPlace,
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${
                            s.agreementInPlace
                              ? "bg-success-bg text-success"
                              : "bg-danger-bg text-danger"
                          }`}
                        >
                          {s.agreementInPlace ? (
                            <>
                              <Check className="h-3 w-3" /> In place
                            </>
                          ) : (
                            "Missing"
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <span className="text-muted-foreground text-xs capitalize">
                            {s.reviewCadence} · {fmtDate(s.lastReviewedAt)}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {overdue && (
                              <span className="text-danger inline-flex items-center gap-0.5 text-[11px] font-medium">
                                <AlertTriangle className="h-3 w-3" /> Overdue
                              </span>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                patch(s.id, { markReviewed: true })
                              }
                              className="text-primary text-[11px] font-medium"
                            >
                              Mark reviewed
                            </button>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={s.status}
                          disabled={busy}
                          aria-label="Status"
                          onChange={(e) =>
                            patch(s.id, { status: e.target.value })
                          }
                          className="border-border bg-card rounded-btn border px-2 py-1 text-xs capitalize"
                        >
                          {SUPPLIER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => remove(s.id)}
                          disabled={busy}
                          className="text-danger inline-flex items-center gap-1 text-xs"
                          aria-label="Delete supplier"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </TableCard>
      )}
    </div>
  );
}
