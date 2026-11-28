"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { TableCard, Badge } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";
import {
  ISO_SIM_AREAS,
  type IsoSimQuestion,
} from "@/content/iso-stage2-questions";

type Resp = { status: string; note: string | null };

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "evidenced", label: "Evidenced" },
  { value: "partial", label: "Partial" },
  { value: "gap", label: "Gap" },
  { value: "na", label: "N/A" },
];

const STATUS_VARIANT: Record<
  string,
  "neutral" | "warning" | "danger" | "success"
> = {
  evidenced: "success",
  partial: "warning",
  gap: "danger",
  na: "neutral",
};

export function IsoAuditSimConsole({
  questions,
  responses,
}: {
  questions: IsoSimQuestion[];
  responses: Record<string, Resp>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function save(questionId: string, data: Partial<Resp>) {
    setBusy(true);
    try {
      const current = responses[questionId];
      const res = await fetch("/api/iso/audit-sim", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          questionId,
          status: data.status ?? current?.status ?? "gap",
          note: data.note ?? current?.note ?? null,
        }),
      });
      if (res.ok) router.refresh();
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {ISO_SIM_AREAS.map((area) => {
        const qs = questions.filter((q) => q.area === area.key);
        if (qs.length === 0) return null;
        return (
          <section key={area.key}>
            <h2 className="mb-2 text-sm font-semibold">
              {area.label}
              <span className="text-text-tertiary ml-2 text-xs font-normal">
                {area.ref}
              </span>
            </h2>
            <TableCard>
              <ul className="divide-border divide-y">
                {qs.map((q) => {
                  const r = responses[q.id];
                  const status = r?.status ?? "";
                  return (
                    <li key={q.id} className="p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">
                            <span className="text-text-tertiary mr-1.5 font-mono text-xs">
                              {q.clause}
                            </span>
                            {q.question}
                          </p>
                          <p className="text-muted-foreground mt-1 text-xs">
                            <span className="font-medium">
                              Auditor expects:
                            </span>{" "}
                            {q.lookFor}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {status && (
                            <Badge
                              variant={STATUS_VARIANT[status] ?? "neutral"}
                              className="capitalize"
                            >
                              {status === "na" ? "N/A" : status}
                            </Badge>
                          )}
                          <select
                            value={status}
                            disabled={busy}
                            aria-label={`Rate: ${q.question}`}
                            onChange={(e) =>
                              save(q.id, { status: e.target.value })
                            }
                            className="border-border bg-card rounded-btn border px-2 py-1 text-xs"
                          >
                            <option value="" disabled>
                              Rate…
                            </option>
                            {STATUS_OPTIONS.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      {(status === "partial" || status === "gap") && (
                        <input
                          defaultValue={r?.note ?? ""}
                          disabled={busy}
                          placeholder="Note: what's missing / the action to close this"
                          onBlur={(e) => {
                            const v = e.target.value.trim();
                            if (v !== (r?.note ?? ""))
                              save(q.id, { note: v || null });
                          }}
                          className="border-border bg-card rounded-btn mt-2 w-full border px-3 py-1.5 text-xs"
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            </TableCard>
          </section>
        );
      })}
    </div>
  );
}
