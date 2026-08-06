"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus, Ban, Globe2, Check, X } from "lucide-react";
import { Card, Button, StatusChip } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";
import type {
  CrossBorderSummary,
  CrossBorderTransferRow,
  IndiaRegionRow,
} from "@/lib/governance/cross-border-queries";
import type { CrossBorderApproval } from "@/lib/governance/cross-border";

const cls =
  "border-border focus:ring-primary/30 w-full rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

const BASES = [
  "contract",
  "intra-group",
  "adequacy",
  "consent",
  "other",
] as const;

export function TransfersConsole({ summary }: { summary: CrossBorderSummary }) {
  return (
    <div className="mt-6 flex flex-col gap-4">
      <ReadinessBanner readiness={summary.readiness} />
      <RestrictedCountries countries={summary.restrictedCountries} />
      <IndiaRegions
        defaults={summary.defaultIndiaRegions}
        custom={summary.customIndiaRegions}
      />
      <TransferRegister transfers={summary.transfers} />
    </div>
  );
}

function ReadinessBanner({
  readiness,
}: {
  readiness: CrossBorderSummary["readiness"];
}) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          §16 readiness
        </p>
        <StatusChip tone={readiness.configured ? "ok" : "risk"}>
          {readiness.configured
            ? "Transfers mapped"
            : `${readiness.missing.length} to address`}
        </StatusChip>
      </div>
      <div className="text-text-tertiary mt-3 grid grid-cols-3 gap-px overflow-hidden rounded-lg border">
        {[
          { label: "Active transfers", value: readiness.active },
          { label: "Missing basis", value: readiness.missingBasis },
          { label: "To restricted", value: readiness.restricted },
        ].map((c) => (
          <div key={c.label} className="bg-card p-3">
            <div
              className={`text-xl font-bold tabular-nums ${
                c.label !== "Active transfers" && c.value > 0
                  ? "text-danger"
                  : ""
              }`}
            >
              {c.value}
            </div>
            <div className="text-xs">{c.label}</div>
          </div>
        ))}
      </div>
      {readiness.missing.length > 0 && (
        <ul className="text-muted-foreground mt-3 space-y-1 text-sm">
          {readiness.missing.map((m) => (
            <li key={m} className="flex items-start gap-2">
              <span className="text-danger mt-0.5">•</span>
              {m}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function RestrictedCountries({
  countries,
}: {
  countries: CrossBorderSummary["restrictedCountries"];
}) {
  const router = useRouter();
  const [country, setCountry] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function add() {
    if (!country.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/governance/cross-border/country", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ country, note }),
      });
      if (!res.ok) throw new Error("Failed");
      setCountry("");
      setNote("");
      toast.success("Added");
      router.refresh();
    } catch {
      toast.error("Failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/governance/cross-border/country?id=${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: csrfHeaders(),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Removed");
      router.refresh();
    } catch {
      toast.error("Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="mb-3 flex items-center gap-2">
        <Ban className="text-danger h-4 w-4" />
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          Restricted destinations · §16(1)
        </p>
      </div>
      <p className="text-text-tertiary mb-3 text-xs">
        Countries the Central Government has notified as restricted for
        transfers. Transfers to these are flagged in the register below.
      </p>
      <div className="mb-3 flex flex-wrap gap-2">
        <input
          placeholder="Country / territory"
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          className={`${cls} max-w-[12rem]`}
        />
        <input
          placeholder="Note (optional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={`${cls} max-w-[16rem]`}
        />
        <Button size="sm" variant="secondary" disabled={busy} onClick={add}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add
        </Button>
      </div>
      {countries.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No restricted countries recorded. (No countries have been officially
          notified under §16(1) yet.)
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {countries.map((c) => (
            <span
              key={c.id}
              className="border-border bg-surface inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs"
              title={c.note ?? undefined}
            >
              {c.country}
              <button
                disabled={busy}
                onClick={() => remove(c.id)}
                className="text-text-tertiary hover:text-danger"
                aria-label={`Remove ${c.country}`}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}

function IndiaRegions({
  defaults,
  custom,
}: {
  defaults: string[];
  custom: IndiaRegionRow[];
}) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function add() {
    if (!code.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/governance/cross-border/india-region", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ code, note }),
      });
      if (!res.ok) throw new Error("Failed");
      setCode("");
      setNote("");
      toast.success("Region added");
      router.refresh();
    } catch {
      toast.error("Failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/governance/cross-border/india-region?id=${id}`,
        { method: "DELETE", credentials: "include", headers: csrfHeaders() },
      );
      if (!res.ok) throw new Error("Failed");
      toast.success("Removed");
      router.refresh();
    } catch {
      toast.error("Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="mb-3 flex items-center gap-2">
        <Globe2 className="text-primary h-4 w-4" />
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          India regions · §16 allow-list
        </p>
      </div>
      <p className="text-text-tertiary mb-3 text-xs">
        Storage locations treated as within India, so a data store hosted there
        is <span className="font-medium">not</span> flagged as a cross-border
        transfer. The built-in defaults always apply; add your own cloud-region
        identifiers (e.g. <code>ap-south-2</code>, <code>in-central</code>).
      </p>
      <div className="mb-3 flex flex-wrap gap-2">
        <input
          placeholder="Region code / identifier"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className={`${cls} max-w-[14rem]`}
        />
        <input
          placeholder="Note (optional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={`${cls} max-w-[16rem]`}
        />
        <Button size="sm" variant="secondary" disabled={busy} onClick={add}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add
        </Button>
      </div>
      <div className="flex flex-col gap-3">
        <div>
          <p className="text-text-tertiary mb-1.5 text-xs font-medium">
            Built-in (read-only)
          </p>
          <div className="flex flex-wrap gap-2">
            {defaults.map((d) => (
              <span
                key={d}
                className="border-border bg-surface text-muted-foreground inline-flex items-center rounded-full border px-2.5 py-1 text-xs"
              >
                {d}
              </span>
            ))}
          </div>
        </div>
        {custom.length > 0 && (
          <div>
            <p className="text-text-tertiary mb-1.5 text-xs font-medium">
              Your additions
            </p>
            <div className="flex flex-wrap gap-2">
              {custom.map((c) => (
                <span
                  key={c.id}
                  className="border-primary/30 bg-primary/5 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs"
                  title={c.note ?? undefined}
                >
                  {c.code}
                  <button
                    disabled={busy}
                    onClick={() => remove(c.id)}
                    className="text-text-tertiary hover:text-danger"
                    aria-label={`Remove ${c.code}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

const APPROVAL_TONE: Record<
  CrossBorderApproval,
  "ok" | "risk" | "bad" | "idle"
> = {
  draft: "idle",
  pending: "risk",
  approved: "ok",
  rejected: "bad",
};

function TransferRegister({
  transfers,
}: {
  transfers: CrossBorderTransferRow[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    destination: "",
    recipient: "",
    purpose: "",
    dataCategories: "",
    basis: "contract",
    safeguards: "",
    riskAssessment: "",
  });

  async function add() {
    if (!form.destination.trim()) {
      toast.error("Destination is required");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/governance/cross-border/transfer", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          destination: form.destination,
          recipient: form.recipient,
          purpose: form.purpose,
          dataCategories: form.dataCategories
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          basis: form.basis,
          safeguards: form.safeguards,
          riskAssessment: form.riskAssessment,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Transfer recorded");
      setOpen(false);
      setForm({
        destination: "",
        recipient: "",
        purpose: "",
        dataCategories: "",
        basis: "contract",
        safeguards: "",
        riskAssessment: "",
      });
      router.refresh();
    } catch {
      toast.error("Failed");
    } finally {
      setBusy(false);
    }
  }

  async function setApproval(id: string, approval: CrossBorderApproval) {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/governance/cross-border/transfer?id=${id}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json", ...csrfHeaders() },
          body: JSON.stringify({ approval }),
        },
      );
      if (!res.ok) throw new Error("Failed");
      toast.success(
        approval === "approved"
          ? "Transfer approved"
          : approval === "rejected"
            ? "Transfer rejected"
            : approval === "pending"
              ? "Submitted for approval"
              : "Reopened",
      );
      router.refresh();
    } catch {
      toast.error("Failed");
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(id: string, status: string) {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/governance/cross-border/transfer?id=${id}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json", ...csrfHeaders() },
          body: JSON.stringify({ status }),
        },
      );
      if (!res.ok) throw new Error("Failed");
      toast.success("Updated");
      router.refresh();
    } catch {
      toast.error("Failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this transfer record?")) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/governance/cross-border/transfer?id=${id}`,
        { method: "DELETE", credentials: "include", headers: csrfHeaders() },
      );
      if (!res.ok) throw new Error("Failed");
      toast.success("Deleted");
      router.refresh();
    } catch {
      toast.error("Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          Transfer register · §16
        </p>
        <Button size="sm" variant="secondary" onClick={() => setOpen(!open)}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add transfer
        </Button>
      </div>

      {open && (
        <div className="border-border mb-4 grid gap-2 rounded-lg border p-3 sm:grid-cols-2">
          <input
            placeholder="Destination country *"
            value={form.destination}
            onChange={(e) => setForm({ ...form, destination: e.target.value })}
            className={cls}
          />
          <input
            placeholder="Recipient entity"
            value={form.recipient}
            onChange={(e) => setForm({ ...form, recipient: e.target.value })}
            className={cls}
          />
          <select
            value={form.basis}
            onChange={(e) => setForm({ ...form, basis: e.target.value })}
            aria-label="Transfer basis"
            className={cls}
          >
            {BASES.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          <input
            placeholder="Purpose"
            value={form.purpose}
            onChange={(e) => setForm({ ...form, purpose: e.target.value })}
            className={cls}
          />
          <input
            placeholder="Data categories (comma-separated)"
            value={form.dataCategories}
            onChange={(e) =>
              setForm({ ...form, dataCategories: e.target.value })
            }
            className={`${cls} sm:col-span-2`}
          />
          <input
            placeholder="Safeguards (SCCs, encryption, etc.)"
            value={form.safeguards}
            onChange={(e) => setForm({ ...form, safeguards: e.target.value })}
            className={`${cls} sm:col-span-2`}
          />
          <textarea
            placeholder="Transfer-impact assessment (risks, recipient-country protections, mitigations)"
            value={form.riskAssessment}
            onChange={(e) =>
              setForm({ ...form, riskAssessment: e.target.value })
            }
            rows={2}
            className={`${cls} sm:col-span-2`}
          />
          <div className="sm:col-span-2">
            <Button disabled={busy} onClick={add}>
              Save transfer
            </Button>
          </div>
        </div>
      )}

      {transfers.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No cross-border transfers recorded yet.
        </p>
      ) : (
        <div className="border-border overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-surface text-text-tertiary text-left text-xs">
              <tr>
                <th className="px-3 py-2 font-medium">Destination</th>
                <th className="px-3 py-2 font-medium">Basis</th>
                <th className="px-3 py-2 font-medium">Categories</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">§16 approval</th>
                <th className="px-3 py-2 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {transfers.map((t) => (
                <tr key={t.id} className="border-border border-t">
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2 font-medium">
                      {t.destination}
                      {t.restricted && (
                        <StatusChip tone="bad">Restricted</StatusChip>
                      )}
                    </div>
                    {t.recipient && (
                      <div className="text-text-tertiary text-xs">
                        {t.recipient}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {t.basis ? (
                      <span className="text-xs">{t.basis}</span>
                    ) : (
                      <StatusChip tone="risk">No basis</StatusChip>
                    )}
                  </td>
                  <td className="text-muted-foreground px-3 py-2 text-xs">
                    {t.dataCategories.length
                      ? t.dataCategories.join(", ")
                      : "—"}
                  </td>
                  <td className="px-3 py-2">
                    <select
                      value={t.status}
                      disabled={busy}
                      onChange={(e) => setStatus(t.id, e.target.value)}
                      className="border-border rounded-md border px-1.5 py-1 text-xs"
                    >
                      <option value="active">active</option>
                      <option value="ceased">ceased</option>
                    </select>
                  </td>
                  <td className="px-3 py-2 align-top">
                    <div className="flex flex-col gap-1.5">
                      <StatusChip tone={APPROVAL_TONE[t.approval]}>
                        {t.approval}
                        {t.decidedAt ? ` · ${t.decidedAt}` : ""}
                      </StatusChip>
                      {!t.riskAssessment && (
                        <span className="text-text-tertiary text-[11px]">
                          No transfer-impact assessment
                        </span>
                      )}
                      <div className="flex flex-wrap gap-2 text-xs">
                        {t.approval === "draft" && (
                          <button
                            disabled={busy}
                            onClick={() => setApproval(t.id, "pending")}
                            className="text-primary hover:underline disabled:opacity-50"
                          >
                            Submit
                          </button>
                        )}
                        {t.approval === "pending" && (
                          <>
                            <button
                              disabled={busy}
                              onClick={() => setApproval(t.id, "approved")}
                              className="text-success inline-flex items-center gap-0.5 hover:underline disabled:opacity-50"
                            >
                              <Check className="h-3 w-3" />
                              Approve
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => setApproval(t.id, "rejected")}
                              className="text-danger inline-flex items-center gap-0.5 hover:underline disabled:opacity-50"
                            >
                              <X className="h-3 w-3" />
                              Reject
                            </button>
                          </>
                        )}
                        {(t.approval === "approved" ||
                          t.approval === "rejected") && (
                          <button
                            disabled={busy}
                            onClick={() => setApproval(t.id, "draft")}
                            className="text-text-tertiary hover:text-primary hover:underline disabled:opacity-50"
                          >
                            Reopen
                          </button>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right align-top">
                    <button
                      disabled={busy}
                      onClick={() => remove(t.id)}
                      className="text-text-tertiary hover:text-danger text-xs"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
