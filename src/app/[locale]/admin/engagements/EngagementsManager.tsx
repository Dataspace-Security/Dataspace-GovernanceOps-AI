"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { useRouter } from "@/i18n/navigation";
import { Button, Card, inputClass } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";

type EngagementRow = {
  id: string;
  consultant: string;
  client: string;
  status: string;
  createdAt: string;
};

/**
 * Super-Admin tool to attach a consultant to an existing client org (create a
 * ClientEngagement) and revoke engagements. Cross-tenant, so Super Admin only.
 */
export function EngagementsManager({
  consultants,
  orgs,
  initialEngagements,
}: {
  consultants: { id: string; label: string }[];
  orgs: { id: string; name: string }[];
  initialEngagements: EngagementRow[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState<EngagementRow[]>(initialEngagements);
  const [consultantUserId, setConsultantUserId] = useState("");
  const [clientOrgId, setClientOrgId] = useState("");
  const [busy, setBusy] = useState(false);

  async function assign() {
    if (!consultantUserId || !clientOrgId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/engagements", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ consultantUserId, clientOrgId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      // Reflect the new engagement immediately (replace any existing row for
      // the same consultant+client so re-assigning isn't duplicated).
      const consultantLabel =
        consultants.find((c) => c.id === consultantUserId)?.label ?? "—";
      const clientLabel = orgs.find((o) => o.id === clientOrgId)?.name ?? "—";
      const newRow: EngagementRow = {
        id: data.id,
        consultant: consultantLabel.replace(/\s*\(.*\)$/, ""),
        client: clientLabel,
        status: "active",
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setRows((r) => [newRow, ...r.filter((x) => x.id !== data.id)]);
      toast.success("Engagement created");
      setConsultantUserId("");
      setClientOrgId("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/engagements?id=${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: csrfHeaders(),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed");
      }
      setRows((r) => r.filter((x) => x.id !== id));
      toast.success("Engagement revoked");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-4">
      <Card>
        <p className="text-sm font-semibold">Assign a consultant to a client</p>
        {consultants.length === 0 ? (
          <p className="text-muted-foreground mt-2 text-sm">
            No consultant users yet — create one in Admin → Users (Super Admin
            sets the Consultant role).
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="text-sm font-medium">
              Consultant
              <select
                value={consultantUserId}
                onChange={(e) => setConsultantUserId(e.target.value)}
                className={`${inputClass} mt-1 block`}
              >
                <option value="">Select…</option>
                {consultants.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium">
              Client organisation
              <select
                value={clientOrgId}
                onChange={(e) => setClientOrgId(e.target.value)}
                className={`${inputClass} mt-1 block`}
              >
                <option value="">Select…</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
            <Button
              onClick={assign}
              disabled={busy || !consultantUserId || !clientOrgId}
            >
              Assign
            </Button>
          </div>
        )}
      </Card>

      <Card padded={false}>
        <div className="border-border border-b px-5 py-3 text-sm font-semibold">
          Engagements ({rows.length})
        </div>
        {rows.length === 0 ? (
          <p className="text-muted-foreground px-5 py-8 text-center text-sm">
            No engagements yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-muted-foreground border-border border-b text-left text-xs tracking-wide uppercase">
                  <th className="px-5 py-2 font-semibold">Consultant</th>
                  <th className="px-5 py-2 font-semibold">Client</th>
                  <th className="px-5 py-2 font-semibold">Status</th>
                  <th className="px-5 py-2 font-semibold">Since</th>
                  <th className="px-5 py-2 font-semibold"></th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-surface-muted">
                    <td className="px-5 py-3 font-medium">{r.consultant}</td>
                    <td className="px-5 py-3">{r.client}</td>
                    <td className="px-5 py-3 capitalize">{r.status}</td>
                    <td className="text-muted-foreground px-5 py-3 tabular-nums">
                      {r.createdAt}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => revoke(r.id)}
                        disabled={busy}
                        className="text-danger hover:bg-danger/10 rounded-md px-2.5 py-1 text-xs font-semibold disabled:opacity-50"
                      >
                        Revoke
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
