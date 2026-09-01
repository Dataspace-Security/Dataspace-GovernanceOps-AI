"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Link } from "@/i18n/navigation";
import toast from "react-hot-toast";
import { Database, Globe, Lock, Plus, Pencil, Trash2 } from "lucide-react";
import { Card, Button, Input, StatusChip } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";

type Store = {
  id: string;
  name: string;
  type: string;
  region: string | null;
  environment: string;
  encryptionAtRest: boolean;
  retentionDays: number | null;
  source: string | null;
  categories: string[];
  sensitive: boolean;
  childrensData: boolean;
  crossBorder: boolean;
  risk: number;
  band: "low" | "medium" | "high" | "critical";
  retention: "n/a" | "ok" | "approaching" | "overdue";
  ropaLinks: number;
  accessCount: number;
};

const BAND_TONE: Record<Store["band"], "ok" | "risk" | "bad"> = {
  low: "ok",
  medium: "risk",
  high: "bad",
  critical: "bad",
};

const RETENTION_TONE: Record<
  Store["retention"],
  "ok" | "risk" | "bad" | "idle"
> = { ok: "ok", approaching: "risk", overdue: "bad", "n/a": "idle" };

const TYPES = [
  ["database", "Database"],
  ["object_storage", "Object storage"],
  ["saas", "SaaS"],
  ["file_share", "File share"],
  ["spreadsheet", "Spreadsheet"],
] as const;

const EMPTY = {
  name: "",
  type: "database",
  region: "",
  environment: "prod",
  encryptionAtRest: false,
  retentionDays: "",
  categories: "",
  sensitive: false,
  childrensData: false,
};

export function DataStorePanel({ stores }: { stores: Store[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<typeof EMPTY>({ ...EMPTY });

  async function create() {
    if (!form.name.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/data-stores", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          name: form.name,
          type: form.type,
          region: form.region || undefined,
          environment: form.environment,
          encryptionAtRest: form.encryptionAtRest,
          retentionDays: form.retentionDays ? Number(form.retentionDays) : null,
          categories: form.categories
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean),
          sensitive: form.sensitive,
          childrensData: form.childrensData,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Data store added");
      setForm({ ...EMPTY });
      setOpen(false);
      setEditingId(null);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(s: Store) {
    setEditingId(s.id);
    setForm({
      name: s.name,
      type: s.type,
      region: s.region ?? "",
      environment: s.environment,
      encryptionAtRest: s.encryptionAtRest,
      retentionDays: s.retentionDays != null ? String(s.retentionDays) : "",
      categories: s.categories.join(", "),
      sensitive: s.sensitive,
      childrensData: s.childrensData,
    });
    setOpen(true);
  }

  async function update() {
    if (!editingId || !form.name.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/data-stores?id=${editingId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          name: form.name,
          type: form.type,
          region: form.region || undefined,
          environment: form.environment,
          encryptionAtRest: form.encryptionAtRest,
          retentionDays: form.retentionDays ? Number(form.retentionDays) : null,
          categories: form.categories
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean),
          sensitive: form.sensitive,
          childrensData: form.childrensData,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Data store updated");
      setForm({ ...EMPTY });
      setOpen(false);
      setEditingId(null);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  function closeForm() {
    setOpen(false);
    setForm({ ...EMPTY });
    setEditingId(null);
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/data-stores?id=${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: { ...csrfHeaders() },
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Removed");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const crossBorder = stores.filter((s) => s.crossBorder).length;
  const unencrypted = stores.filter((s) => !s.encryptionAtRest).length;

  return (
    <div className="mt-8">
      {/* Summary ribbon */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Data stores" value={stores.length} />
        <Stat
          label="Cross-border §16"
          value={crossBorder}
          warn={crossBorder > 0}
        />
        <Stat label="Unencrypted" value={unencrypted} warn={unencrypted > 0} />
        <Stat
          label="High risk"
          value={
            stores.filter((s) => s.band === "high" || s.band === "critical")
              .length
          }
          warn={stores.some((s) => s.band === "high" || s.band === "critical")}
        />
      </div>

      <div className="mt-6 flex items-center justify-between">
        <h2 className="text-lg font-bold">Register</h2>
        <Button
          onClick={() => (editingId ? closeForm() : setOpen((o) => !o))}
          disabled={busy}
        >
          {editingId ? (
            "Cancel"
          ) : (
            <>
              <Plus className="h-4 w-4" /> Add data store
            </>
          )}
        </Button>
      </div>

      {open && (
        <Card className="mt-3 flex flex-col gap-3">
          <p className="text-muted-foreground text-xs">
            {editingId ? "Editing data store" : "Add a new data store"}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name">
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Production users DB"
              />
            </Field>
            <Field label="Type">
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="border-border bg-card w-full rounded-md border px-3 py-2 text-sm"
              >
                {TYPES.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Region (e.g. ap-south-1)">
              <Input
                value={form.region}
                onChange={(e) => setForm({ ...form, region: e.target.value })}
                placeholder="ap-south-1"
              />
            </Field>
            <Field label="Environment">
              <select
                value={form.environment}
                onChange={(e) =>
                  setForm({ ...form, environment: e.target.value })
                }
                className="border-border bg-card w-full rounded-md border px-3 py-2 text-sm"
              >
                <option value="prod">Production</option>
                <option value="staging">Staging</option>
                <option value="dev">Dev</option>
              </select>
            </Field>
            <Field label="Data categories (comma-separated)">
              <Input
                value={form.categories}
                onChange={(e) =>
                  setForm({ ...form, categories: e.target.value })
                }
                placeholder="contact details, financial, health"
              />
            </Field>
            <Field label="Retention (days, optional)">
              <Input
                type="number"
                value={form.retentionDays}
                onChange={(e) =>
                  setForm({ ...form, retentionDays: e.target.value })
                }
                placeholder="365"
              />
            </Field>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.encryptionAtRest}
                onChange={(e) =>
                  setForm({ ...form, encryptionAtRest: e.target.checked })
                }
              />
              Encrypted at rest
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.sensitive}
                onChange={(e) =>
                  setForm({ ...form, sensitive: e.target.checked })
                }
              />
              Contains sensitive data
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.childrensData}
                onChange={(e) =>
                  setForm({ ...form, childrensData: e.target.checked })
                }
              />
              Contains children&apos;s data
            </label>
          </div>
          <div>
            <Button
              onClick={editingId ? update : create}
              disabled={busy || !form.name.trim()}
            >
              {editingId ? "Update" : "Save data store"}
            </Button>
          </div>
        </Card>
      )}

      <div className="mt-4 flex flex-col gap-2">
        {stores.length === 0 && (
          <Card className="text-muted-foreground text-sm">
            No data stores yet. Add the systems that hold personal data, or
            discover them from a connected integration.
          </Card>
        )}
        {stores.map((s) => (
          <Card key={s.id} className="flex flex-col gap-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Database className="text-muted-foreground h-4 w-4 shrink-0" />
                  <Link
                    href={`/governance/data-stores/${s.id}`}
                    className="hover:text-primary truncate font-semibold hover:underline"
                  >
                    {s.name}
                  </Link>
                  <span className="text-text-tertiary text-xs capitalize">
                    {s.type.replace("_", " ")} · {s.environment}
                  </span>
                </div>
                <div className="text-text-tertiary mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                  <span className="inline-flex items-center gap-1">
                    <Globe className="h-3 w-3" />
                    {s.region || "region unknown"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Lock className="h-3 w-3" />
                    {s.encryptionAtRest ? "encrypted" : "not encrypted"}
                  </span>
                  {s.categories.length > 0 && (
                    <span>{s.categories.join(", ")}</span>
                  )}
                  <span>
                    {s.ropaLinks} RoPA · {s.accessCount} access
                  </span>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {s.crossBorder && (
                  <StatusChip tone="risk">Cross-border</StatusChip>
                )}
                {s.sensitive && <StatusChip tone="risk">Sensitive</StatusChip>}
                {s.childrensData && (
                  <StatusChip tone="bad">Children&apos;s</StatusChip>
                )}
                {s.retention !== "n/a" && (
                  <StatusChip tone={RETENTION_TONE[s.retention]}>
                    Retention: {s.retention}
                  </StatusChip>
                )}
                <StatusChip tone={BAND_TONE[s.band]}>
                  {s.band} · {s.risk}
                </StatusChip>
                <button
                  type="button"
                  onClick={() => startEdit(s)}
                  disabled={busy}
                  className="text-text-tertiary hover:text-primary"
                  aria-label="Edit"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => remove(s.id)}
                  disabled={busy}
                  className="text-text-tertiary hover:text-danger"
                  aria-label="Remove"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="text-text-tertiary flex flex-col gap-1 text-xs font-medium">
      {label}
      {children}
    </label>
  );
}

function Stat({
  label,
  value,
  warn,
}: {
  label: string;
  value: number;
  warn?: boolean;
}) {
  return (
    <Card className="py-3">
      <p className="text-text-tertiary text-[11px] font-semibold tracking-wide uppercase">
        {label}
      </p>
      <p
        className={`mt-1 text-2xl font-extrabold ${warn ? "text-danger" : ""}`}
      >
        {value}
      </p>
    </Card>
  );
}
