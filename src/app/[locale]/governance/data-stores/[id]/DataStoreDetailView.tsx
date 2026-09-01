"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Database,
  ShieldAlert,
  Link2,
  Users,
  X,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Card, Button, StatusChip } from "@/components/ui";
import type { DataStoreDetail } from "@/lib/governance/data-store-queries";
import { csrfHeaders } from "@/lib/csrf";

const BAND_TONE = {
  low: "ok",
  medium: "risk",
  high: "bad",
  critical: "bad",
} as const;

export function DataStoreDetailView({ detail }: { detail: DataStoreDetail }) {
  const router = useRouter();
  const { store } = detail;
  const [busy, setBusy] = useState(false);
  const [ropaPick, setRopaPick] = useState("");
  const [personPick, setPersonPick] = useState("");

  async function send(url: string, method: string, body?: object, ok = "Done") {
    setBusy(true);
    try {
      const headers: Record<string, string> = { ...csrfHeaders() };
      if (body) headers["Content-Type"] = "application/json";
      const res = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success(ok);
      router.refresh();
      return data;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
      return null;
    } finally {
      setBusy(false);
    }
  }

  const linkedRopa = detail.ropaOptions.filter((o) =>
    store.linkedRopaIds.includes(o.id),
  );
  const unlinkedRopa = detail.ropaOptions.filter(
    (o) => !store.linkedRopaIds.includes(o.id),
  );
  const accessIds = new Set(store.access.map((a) => a.personId));
  const grantable = detail.personnelOptions.filter((p) => !accessIds.has(p.id));

  async function startDpia() {
    const data = await send(
      "/api/dpia",
      "POST",
      {
        title: `DPIA: ${store.name}`,
        processingDesc: `High-risk processing in data store "${store.name}" (${store.type}, ${store.region ?? "region unknown"}). Categories: ${store.categories.join(", ") || "—"}.`,
      },
      "DPIA started",
    );
    if (data?.id) router.push(`/governance/dpia/${data.id}`);
  }

  return (
    <div>
      <Link
        href="/governance/data-stores"
        className="text-primary mb-4 inline-flex items-center gap-1 text-sm font-medium hover:underline"
      >
        <ArrowLeft className="h-4 w-4" /> Data Stores
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-extrabold tracking-tight">
            <Database className="h-6 w-6" /> {store.name}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm capitalize">
            {store.type.replace("_", " ")} · {store.environment} ·{" "}
            {store.region || "region unknown"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {store.crossBorder && (
            <StatusChip tone="risk">Cross-border §16</StatusChip>
          )}
          {!store.encryptionAtRest && (
            <StatusChip tone="bad">Not encrypted</StatusChip>
          )}
          {store.retention !== "n/a" && (
            <StatusChip
              tone={
                store.retention === "overdue"
                  ? "bad"
                  : store.retention === "approaching"
                    ? "risk"
                    : "ok"
              }
            >
              Retention: {store.retention}
            </StatusChip>
          )}
          <StatusChip tone={BAND_TONE[store.band]}>
            Risk {store.band} · {store.risk}
          </StatusChip>
        </div>
      </div>

      {/* DPIA bridge */}
      {(store.sensitive || store.childrensData) && (
        <Card className="border-warning/40 mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2">
            <ShieldAlert className="text-warning mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">
                {store.childrensData
                  ? "Children's data present"
                  : "Sensitive data present"}{" "}
                — a DPIA is recommended
              </p>
              <p className="text-muted-foreground text-sm">
                Under DPDP, significant-risk processing (sensitive or
                children&apos;s data) calls for a Data Protection Impact
                Assessment.
              </p>
            </div>
          </div>
          <Button onClick={startDpia} disabled={busy}>
            <ShieldAlert className="h-4 w-4" /> Start DPIA
          </Button>
        </Card>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {/* Categories */}
        <Card>
          <p className="font-semibold">Data categories</p>
          {store.categoryRows.length === 0 ? (
            <p className="text-muted-foreground mt-2 text-sm">
              No categories recorded.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-1.5">
              {store.categoryRows.map((c) => (
                <li key={c.id} className="flex items-center gap-2 text-sm">
                  <span className="flex-1">{c.category}</span>
                  {c.sensitive && (
                    <StatusChip tone="risk">Sensitive</StatusChip>
                  )}
                  {c.childrensData && (
                    <StatusChip tone="bad">Children&apos;s</StatusChip>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* RoPA links */}
        <Card>
          <p className="flex items-center gap-1.5 font-semibold">
            <Link2 className="h-4 w-4" /> Linked RoPA records
          </p>
          <ul className="mt-3 flex flex-col gap-1.5">
            {linkedRopa.length === 0 && (
              <li className="text-muted-foreground text-sm">
                No RoPA records linked.
              </li>
            )}
            {linkedRopa.map((r) => (
              <li key={r.id} className="flex items-center gap-2 text-sm">
                <span className="flex-1 truncate">{r.label}</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    send(
                      `/api/data-stores/link?dataStoreId=${store.id}&ropaId=${r.id}`,
                      "DELETE",
                      undefined,
                      "Unlinked",
                    )
                  }
                  className="text-text-tertiary hover:text-danger"
                  aria-label="Unlink"
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
          {unlinkedRopa.length > 0 && (
            <div className="mt-3 flex gap-2">
              <select
                value={ropaPick}
                onChange={(e) => setRopaPick(e.target.value)}
                className="border-border bg-card min-w-0 flex-1 rounded-md border px-2 py-1.5 text-sm"
              >
                <option value="">Link a RoPA record…</option>
                {unlinkedRopa.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                disabled={busy || !ropaPick}
                onClick={async () => {
                  await send(
                    "/api/data-stores/link",
                    "POST",
                    { dataStoreId: store.id, ropaId: ropaPick },
                    "Linked",
                  );
                  setRopaPick("");
                }}
              >
                Link
              </Button>
            </div>
          )}
        </Card>

        {/* Access */}
        <Card className="lg:col-span-2">
          <p className="flex items-center gap-1.5 font-semibold">
            <Users className="h-4 w-4" /> Who can access this store
          </p>
          <ul className="mt-3 flex flex-col gap-1.5">
            {store.access.length === 0 && (
              <li className="text-muted-foreground text-sm">
                No personnel have recorded access.
              </li>
            )}
            {store.access.map((a) => (
              <li key={a.id} className="flex items-center gap-2 text-sm">
                <span className="flex-1 truncate">
                  {a.name}{" "}
                  <span className="text-text-tertiary">({a.email})</span>
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    send(
                      `/api/personnel/access?accessId=${a.id}`,
                      "DELETE",
                      undefined,
                      "Access revoked",
                    )
                  }
                  className="text-text-tertiary hover:text-danger"
                  aria-label="Revoke access"
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
          {grantable.length > 0 && (
            <div className="mt-3 flex gap-2">
              <select
                value={personPick}
                onChange={(e) => setPersonPick(e.target.value)}
                className="border-border bg-card min-w-0 flex-1 rounded-md border px-2 py-1.5 text-sm"
              >
                <option value="">Grant access to…</option>
                {grantable.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.email})
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                disabled={busy || !personPick}
                onClick={async () => {
                  await send(
                    "/api/personnel/access",
                    "POST",
                    { personnelId: personPick, dataStoreId: store.id },
                    "Access granted",
                  );
                  setPersonPick("");
                }}
              >
                Grant
              </Button>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
