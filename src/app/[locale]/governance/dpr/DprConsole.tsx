"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Copy, Share2 } from "lucide-react";
import { Card, StatusChip } from "@/components/ui";
import { EmbedCodeSection } from "@/components/governance/EmbedCodeSection";
import { Link } from "@/i18n/navigation";
import { csrfHeaders } from "@/lib/csrf";
import type { DsrListItem } from "@/lib/dsr/queries";

const SLA_TONE = {
  on_track: "ok",
  due_soon: "risk",
  overdue: "bad",
  closed: "idle",
} as const;

const SLA_LABEL = {
  on_track: "On track",
  due_soon: "Due soon",
  overdue: "Overdue",
  closed: "Closed",
} as const;

const TYPE_LABEL: Record<string, string> = {
  access: "Access",
  correction: "Correction",
  erasure: "Erasure",
  nomination: "Nomination",
  consent_withdrawal: "Consent withdrawal",
  grievance: "Grievance",
};

export function DprConsole({
  requests,
  share,
  baseUrl,
}: {
  requests: DsrListItem[];
  share: { token: string | null; enabled: boolean };
  baseUrl: string;
}) {
  const [filter, setFilter] = useState<"all" | "open" | "overdue">("all");
  const [enabled, setEnabled] = useState(share.enabled);
  const [token, setToken] = useState(share.token);
  const [busy, setBusy] = useState(false);

  const shown = requests.filter((r) => {
    if (filter === "overdue") return r.sla === "overdue";
    if (filter === "open") return r.sla !== "closed";
    return true;
  });
  const overdue = requests.filter((r) => r.sla === "overdue").length;
  const open = requests.filter((r) => r.sla !== "closed").length;

  const link = token ? `${baseUrl}/en/dpr/${token}` : null;
  const embedLink = token ? `${baseUrl}/embed/dpr/${token}` : null;

  async function toggleShare() {
    setBusy(true);
    try {
      const res = await fetch("/api/dpr-share", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ enabled: !enabled }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setEnabled(data.enabled);
      setToken(data.token);
      toast.success(
        data.enabled ? "Intake link enabled" : "Intake link disabled",
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 flex flex-col gap-4">
      {/* Public intake link */}
      <Card className="flex flex-wrap items-center gap-3">
        <p className="flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase">
          <Share2 className="h-3.5 w-3.5" /> Public intake link
        </p>
        <button
          type="button"
          onClick={toggleShare}
          disabled={busy}
          className={
            enabled
              ? "border-border rounded-full border px-3 py-1 text-xs font-semibold"
              : "bg-primary text-primary-foreground rounded-full px-3 py-1 text-xs font-semibold"
          }
        >
          {enabled ? "Disable" : "Enable"}
        </button>
        {enabled && link && (
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(link);
              toast.success("Link copied");
            }}
            className="text-primary inline-flex items-center gap-1 text-xs font-semibold"
          >
            <Copy className="h-3.5 w-3.5" /> Copy link
          </button>
        )}
      </Card>

      <EmbedCodeSection
        embedUrl={embedLink}
        title="Data Principal Request"
        notReadyMessage="Enable the public intake link above to generate your embed code."
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {(["all", "open", "overdue"] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={
              filter === f
                ? "bg-primary text-primary-foreground rounded-full px-3 py-1 text-sm font-semibold capitalize"
                : "border-border text-muted-foreground rounded-full border px-3 py-1 text-sm font-semibold capitalize"
            }
          >
            {f}
            {f === "overdue"
              ? ` (${overdue})`
              : f === "open"
                ? ` (${open})`
                : ""}
          </button>
        ))}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- CSV download */}
        <a
          href="/api/dpr-export"
          className="border-border hover:bg-surface-muted ml-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold"
        >
          Export CSV
        </a>
      </div>

      {/* List */}
      {shown.length === 0 ? (
        <Card className="text-center">
          <p className="text-muted-foreground text-sm">No requests.</p>
        </Card>
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-border text-text-tertiary border-b text-left text-xs">
                <th className="px-4 py-3 font-semibold">Principal</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">SLA</th>
                <th className="px-4 py-3 font-semibold">Due</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-border/60 border-b">
                  <td className="px-4 py-3">
                    <Link
                      href={`/governance/dpr/${r.id}`}
                      className="font-medium hover:underline"
                    >
                      {r.principalName}
                    </Link>
                    <span className="text-text-tertiary block text-xs">
                      {r.principalEmail}
                    </span>
                    {/* S46-1: email-OTP identity verification. Only portal
                        intake is OTP-verifiable; manual/system rows have no
                        indicator. */}
                    {r.source === "portal" && (
                      <StatusChip
                        tone={r.identityVerified ? "ok" : "idle"}
                        className="mt-1 px-1.5 py-0.5 text-[10px]"
                      >
                        {r.identityVerified ? "Verified" : "Unverified"}
                      </StatusChip>
                    )}
                  </td>
                  <td className="px-4 py-3">{TYPE_LABEL[r.type] ?? r.type}</td>
                  <td className="px-4 py-3 capitalize">
                    {r.status.replace("_", " ")}
                  </td>
                  <td className="px-4 py-3">
                    <StatusChip tone={SLA_TONE[r.sla]}>
                      {SLA_LABEL[r.sla]}
                    </StatusChip>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{r.slaDueAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
