"use client";

import { useEffect, useId, useState } from "react";
import toast from "react-hot-toast";
import {
  Table2,
  Workflow,
  ShieldCheck,
  TrendingUp,
  Grid3x3,
  Plus,
  Pencil,
  Trash2,
  Sparkles,
} from "lucide-react";
import { Badge, Button, Card, Input, inputClass } from "@/components/ui";
import { cn } from "@/lib/utils";
import { csrfHeaders } from "@/lib/csrf";
import { DOMAINS } from "@/content/domains";

type RiskRating = "high" | "med" | "low";
type HeatCell = {
  likelihood: RiskRating;
  impact: RiskRating;
  zone: "low" | "med" | "high";
  controls: string[];
};
type Maturity = {
  currentLevel: string;
  targetLevel: string;
  byDimension: { name: string; score: number; level: string }[];
  estimatedEffortMonths: number;
} | null;

type RopaEntry = {
  id: string;
  department: string;
  dataCategories: string[];
  purpose: string;
  legalBasis: string | null;
  retention: string | null;
  recipients: string[];
  crossBorder: boolean;
  owner: string | null;
};
type Source = {
  id: string;
  type: string;
  name: string;
  dataCategories: string[];
};
type Storage = {
  id: string;
  type: string;
  name: string;
  location: string | null;
};

const MATURITY_LABEL: Record<string, string> = {
  L1_ad_hoc: "L1 · Ad hoc",
  L2_developing: "L2 · Developing",
  L3_managed: "L3 · Managed",
  L4_measured: "L4 · Measured",
  L5_optimized: "L5 · Optimized",
};
const ZONE_BG = {
  high: "bg-danger/20 text-danger",
  med: "bg-warning/20 text-warning",
  low: "bg-success/20 text-success",
};

const SOURCE_LABEL: Record<string, string> = {
  website: "Website",
  app: "App",
  crm: "CRM",
  hrms: "HRMS",
  erp: "ERP",
  call_center: "Call Center",
  email: "Email",
};
const STORAGE_LABEL: Record<string, string> = {
  aws: "AWS",
  azure: "Azure",
  gcp: "GCP",
  on_prem: "On-Prem",
};

// Distinct per-source colors so each source (and the edges leaving it) is
// visually traceable through the flow diagram. Cycles if there are more
// sources than colors.
const SOURCE_COLORS = [
  "#6366f1", // indigo
  "#ec4899", // pink
  "#f59e0b", // amber
  "#10b981", // emerald
  "#0ea5e9", // sky
  "#ef4444", // red
  "#8b5cf6", // violet
  "#14b8a6", // teal
  "#f97316", // orange
  "#84cc16", // lime
];
const sourceColor = (i: number) => SOURCE_COLORS[i % SOURCE_COLORS.length];

// Rough India-region detection for a DPDP §16 cross-border flag. Domestic when
// the declared location names India or a known Indian cloud region; otherwise
// the data leaves India. Empty location = unknown (never flagged).
const INDIA_TOKENS = [
  "india",
  "ap-south",
  "asia-south",
  "mumbai",
  "hyderabad",
  "delhi",
  "chennai",
  "bengaluru",
  "bangalore",
  "pune",
  "kolkata",
  "central india",
  "south india",
  "west india",
];
function isCrossBorder(location: string | null | undefined): boolean {
  if (!location) return false;
  const l = location.trim().toLowerCase();
  if (!l || l === "in") return false;
  return !INDIA_TOKENS.some((t) => l.includes(t));
}

type Tab = "ropa" | "dataflow" | "domains" | "maturity" | "risk";

export type GovernanceTab = Tab;

export function AssessmentGovernance({
  assessmentId,
  heatMap,
  maturity,
  activeTab,
  hideTabChrome = false,
}: {
  assessmentId: string;
  heatMap: { levels: RiskRating[]; impacts: RiskRating[]; cells: HeatCell[] };
  maturity: Maturity;
  /** Controlled tab — when set, parent owns which panel is shown. */
  activeTab?: Tab;
  /** Hide the nested RoPA / Data flow / … strip (parent tabs drive the view). */
  hideTabChrome?: boolean;
}) {
  const [internalTab, setTab] = useState<Tab>("ropa");
  const tab = activeTab ?? internalTab;
  return (
    <div className={hideTabChrome ? undefined : "mt-8"}>
      {!hideTabChrome && (
        <div className="border-border flex gap-1 overflow-x-auto border-b">
          <T
            on={tab === "ropa"}
            go={() => setTab("ropa")}
            icon={<Table2 className="h-4 w-4" />}
          >
            RoPA
          </T>
          <T
            on={tab === "dataflow"}
            go={() => setTab("dataflow")}
            icon={<Workflow className="h-4 w-4" />}
          >
            Data flow
          </T>
          <T
            on={tab === "domains"}
            go={() => setTab("domains")}
            icon={<ShieldCheck className="h-4 w-4" />}
          >
            Domains
          </T>
          <T
            on={tab === "maturity"}
            go={() => setTab("maturity")}
            icon={<TrendingUp className="h-4 w-4" />}
          >
            Maturity
          </T>
          <T
            on={tab === "risk"}
            go={() => setTab("risk")}
            icon={<Grid3x3 className="h-4 w-4" />}
          >
            Risk heat map
          </T>
        </div>
      )}
      <div className={hideTabChrome ? undefined : "mt-6"}>
        {tab === "ropa" && <Ropa assessmentId={assessmentId} />}
        {tab === "dataflow" && <DataFlow assessmentId={assessmentId} />}
        {tab === "domains" && <Domains assessmentId={assessmentId} />}
        {tab === "maturity" && <MaturityView maturity={maturity} />}
        {tab === "risk" && <HeatMap heatMap={heatMap} />}
      </div>
    </div>
  );
}

// ── RoPA ─────────────────────────────────────────────────────
function Ropa({ assessmentId }: { assessmentId: string }) {
  const [rows, setRows] = useState<RopaEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dept, setDept] = useState("");
  const [cats, setCats] = useState("");
  const [purpose, setPurpose] = useState("");
  const [legalBasis, setLegalBasis] = useState("");
  const [retention, setRetention] = useState("");
  const titleId = useId();
  const tableTitleId = useId();

  useEffect(() => {
    fetch(`/api/compliance/${assessmentId}/ropa`)
      .then((r) => r.json())
      .then((d) => setRows(d.entries ?? []))
      .catch((e) => console.error(e));
  }, [assessmentId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) {
        setOpen(false);
        resetForm();
        setEditingId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, saving]);

  function resetForm() {
    setDept("");
    setCats("");
    setPurpose("");
    setLegalBasis("");
    setRetention("");
    setEditingId(null);
  }

  function closeModal() {
    if (saving) return;
    setOpen(false);
    resetForm();
    setEditingId(null);
  }

  async function reload() {
    try {
      const d = await fetch(`/api/compliance/${assessmentId}/ropa`).then((r) =>
        r.json(),
      );
      setRows(d.entries ?? []);
    } catch (e) {
      console.error(e);
    }
  }

  async function generate() {
    setBusy(true);
    try {
      const r = await fetch(`/api/compliance/${assessmentId}/ropa`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ generate: true }),
      });
      const d = await r.json();
      toast.success(`Generated ${d.created} row(s) from scope`);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function saveRow() {
    if (!dept.trim()) {
      toast.error("Department is required");
      return;
    }
    setSaving(true);
    try {
      const r = await fetch(`/api/compliance/${assessmentId}/ropa`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          department: dept.trim(),
          dataCategories: cats
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          purpose: purpose.trim() || "—",
          legalBasis: legalBasis.trim() || null,
          retention: retention.trim() || null,
        }),
      });
      if (!r.ok) {
        toast.error("Could not add row");
        return;
      }
      toast.success("Row added");
      setOpen(false);
      resetForm();
      await reload();
    } finally {
      setSaving(false);
    }
  }

  async function del(id: string) {
    setRows((r) => r.filter((x) => x.id !== id));
    await fetch(`/api/compliance/${assessmentId}/ropa?entryId=${id}`, {
      method: "DELETE",
      headers: { ...csrfHeaders() },
      credentials: "include",
    });
  }

  function startEdit(r: RopaEntry) {
    setEditingId(r.id);
    setDept(r.department);
    setCats(r.dataCategories.join(", "));
    setPurpose(r.purpose ?? "");
    setLegalBasis(r.legalBasis ?? "");
    setRetention(r.retention ?? "");
    setOpen(true);
  }

  async function saveEdit() {
    if (!editingId || !dept.trim()) {
      toast.error("Department is required");
      return;
    }
    setSaving(true);
    try {
      const r = await fetch(`/api/compliance/${assessmentId}/ropa`, {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          entryId: editingId,
          department: dept.trim(),
          dataCategories: cats
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          purpose: purpose.trim() || "—",
          legalBasis: legalBasis.trim() || null,
          retention: retention.trim() || null,
        }),
      });
      if (!r.ok) {
        toast.error("Could not update row");
        return;
      }
      toast.success("Row updated");
      setOpen(false);
      resetForm();
      setEditingId(null);
      await reload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id={tableTitleId}
              className="text-base font-bold tracking-tight"
            >
              Record of Processing Activities
            </h2>
            <Badge variant="neutral" className="px-2 py-0.5 tabular-nums">
              {rows.length} {rows.length === 1 ? "record" : "records"}
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Maintain processing purposes, legal bases and retention periods.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={generate}
            disabled={busy}
          >
            <Sparkles className="h-4 w-4" /> Generate from scope
          </Button>
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> Add row
          </Button>
        </div>
      </div>

      <Card padded={false} className="overflow-hidden">
        <div className="overflow-x-auto">
          <table
            aria-labelledby={tableTitleId}
            className="w-full min-w-[960px] table-fixed text-[13px]"
          >
            <colgroup>
              <col className="w-[18%]" />
              <col className="w-[19%]" />
              <col className="w-[24%]" />
              <col className="w-[18%]" />
              <col className="w-[13%]" />
              <col className="w-20" />
            </colgroup>
            <thead className="text-muted-foreground bg-surface-muted [&_th:not(:last-child)]:border-border/70 text-left text-[11px] tracking-wide uppercase [&_th:not(:last-child)]:border-r">
              <tr className="border-border border-b">
                <th scope="col" className="px-4 py-3 font-semibold">
                  Categories
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Department
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Purpose
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Legal basis
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Retention
                </th>
                <th scope="col" className="px-3 py-3 text-right font-semibold">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="[&_td:not(:last-child)]:border-border/60 [&_td:not(:last-child)]:border-r">
              {rows.map((r) => (
                <tr
                  key={r.id}
                  className="border-border/80 hover:bg-surface-muted/60 border-b align-top transition-colors last:border-b-0"
                >
                  <td className="px-4 py-3.5 leading-5 break-words">
                    {r.dataCategories.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {r.dataCategories.map((category, index) => (
                          <span
                            key={`${category}-${index}`}
                            className="border-border bg-surface-muted text-muted-foreground inline-flex max-w-full rounded-md border px-2 py-0.5 text-[11px] font-medium break-all"
                          >
                            {category}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-text-tertiary">Not specified</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 leading-5 font-semibold break-words">
                    {r.department}
                  </td>
                  <td className="text-muted-foreground px-4 py-3.5 leading-5 break-words">
                    {r.purpose && r.purpose !== "—" ? (
                      r.purpose
                    ) : (
                      <span className="text-text-tertiary">Not specified</span>
                    )}
                  </td>
                  <td className="text-muted-foreground px-4 py-3.5 leading-5 break-words">
                    {r.legalBasis ? (
                      r.legalBasis
                    ) : (
                      <span className="text-text-tertiary">Not specified</span>
                    )}
                  </td>
                  <td className="text-muted-foreground px-4 py-3.5 leading-5 break-words">
                    {r.retention ? (
                      r.retention
                    ) : (
                      <span className="text-text-tertiary">Not specified</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(r)}
                        className="text-muted-foreground hover:bg-primary/10 hover:text-primary focus-visible:outline-ring grid h-8 w-8 place-items-center rounded-md transition focus-visible:outline-2"
                        aria-label={`Edit ${r.department} processing activity`}
                        title="Edit"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => del(r.id)}
                        className="text-muted-foreground hover:bg-danger/10 hover:text-danger focus-visible:outline-ring grid h-8 w-8 place-items-center rounded-md transition focus-visible:outline-2"
                        aria-label={`Delete ${r.department} processing activity`}
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="text-muted-foreground px-6 py-14 text-center text-sm"
                  >
                    No processing activities yet. Generate from scope or add
                    your first record.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {open && (
        <div
          className="animate-in fade-in fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm duration-200"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="border-border bg-card shadow-lift w-full max-w-lg space-y-4 rounded-xl border p-6">
            <div>
              <h2 id={titleId} className="text-base font-bold tracking-tight">
                {editingId
                  ? "Edit processing activity"
                  : "Add processing activity"}
              </h2>
              <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
                {editingId
                  ? "Update the department, categories, purpose, legal basis, or retention."
                  : "Capture a department’s processing purpose, legal basis, and retention for the RoPA."}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-foreground text-xs font-semibold">
                  Department <span className="text-danger">*</span>
                </span>
                <Input
                  placeholder="e.g. Marketing"
                  value={dept}
                  onChange={(e) => setDept(e.target.value)}
                  autoFocus
                />
              </label>
              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-foreground text-xs font-semibold">
                  Categories
                </span>
                <Input
                  placeholder="Comma-separated, e.g. Name, Email, Phone"
                  value={cats}
                  onChange={(e) => setCats(e.target.value)}
                />
              </label>
              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-foreground text-xs font-semibold">
                  Purpose
                </span>
                <textarea
                  placeholder="Why is this data processed?"
                  value={purpose}
                  rows={3}
                  onChange={(e) => setPurpose(e.target.value)}
                  className={cn(inputClass, "resize-y")}
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-foreground text-xs font-semibold">
                  Legal basis
                </span>
                <Input
                  placeholder="Consent / Legitimate use"
                  value={legalBasis}
                  onChange={(e) => setLegalBasis(e.target.value)}
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-foreground text-xs font-semibold">
                  Retention
                </span>
                <Input
                  placeholder="e.g. 3 years"
                  value={retention}
                  onChange={(e) => setRetention(e.target.value)}
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                size="sm"
                variant="outline"
                onClick={closeModal}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={editingId ? saveEdit : saveRow}
                disabled={saving}
              >
                {saving ? "Saving…" : editingId ? "Update" : "Save"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Data flow ────────────────────────────────────────────────
type Link = { id: string; sourceId: string; storageId: string };

function DataFlow({ assessmentId }: { assessmentId: string }) {
  const [sources, setSources] = useState<Source[]>([]);
  const [storage, setStorage] = useState<Storage[]>([]);
  const [links, setLinks] = useState<Link[]>([]);
  const [srcName, setSrcName] = useState("");
  const [srcType, setSrcType] = useState("website");
  const [srcCats, setSrcCats] = useState("");
  const [stName, setStName] = useState("");
  const [stType, setStType] = useState("aws");
  const [stLocation, setStLocation] = useState("");
  const [busy, setBusy] = useState(false);

  async function reload() {
    try {
      const d = await fetch(`/api/compliance/${assessmentId}/data-flow`, {
        credentials: "include",
      }).then((r) => r.json());
      setSources(d.sources ?? []);
      setStorage(d.storage ?? []);
      setLinks(d.links ?? []);
    } catch (e) {
      console.error(e);
    }
  }
  useEffect(() => {
    fetch(`/api/compliance/${assessmentId}/data-flow`, {
      credentials: "include",
    })
      .then((r) => r.json())
      .then((d) => {
        setSources(d.sources ?? []);
        setStorage(d.storage ?? []);
        setLinks(d.links ?? []);
      })
      .catch((e) => console.error(e));
  }, [assessmentId]);

  async function addSource() {
    if (!srcName.trim()) return;
    setBusy(true);
    try {
      await fetch(`/api/compliance/${assessmentId}/data-flow`, {
        method: "POST",
        credentials: "include",
        headers: {
          "content-type": "application/json",
          ...csrfHeaders(),
        },
        body: JSON.stringify({
          kind: "source",
          type: srcType,
          name: srcName,
          dataCategories: srcCats
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      setSrcName("");
      setSrcCats("");
      await reload();
    } finally {
      setBusy(false);
    }
  }
  async function addStorage() {
    if (!stName.trim()) return;
    setBusy(true);
    try {
      await fetch(`/api/compliance/${assessmentId}/data-flow`, {
        method: "POST",
        credentials: "include",
        headers: {
          "content-type": "application/json",
          ...csrfHeaders(),
        },
        body: JSON.stringify({
          kind: "storage",
          type: stType,
          name: stName,
          location: stLocation.trim() || undefined,
        }),
      });
      setStName("");
      setStLocation("");
      await reload();
    } finally {
      setBusy(false);
    }
  }
  async function toggleLink(sourceId: string, storageId: string) {
    setBusy(true);
    try {
      const existing = links.find(
        (l) => l.sourceId === sourceId && l.storageId === storageId,
      );
      const res = existing
        ? await fetch(
            `/api/compliance/${assessmentId}/data-flow?kind=link&rowId=${existing.id}`,
            {
              method: "DELETE",
              credentials: "include",
              headers: csrfHeaders(),
            },
          )
        : await fetch(`/api/compliance/${assessmentId}/data-flow`, {
            method: "POST",
            credentials: "include",
            headers: {
              "content-type": "application/json",
              ...csrfHeaders(),
            },
            body: JSON.stringify({ kind: "link", sourceId, storageId }),
          });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        toast.error(j.error ?? `Failed (${res.status})`);
        return;
      }
      await reload();
    } finally {
      setBusy(false);
    }
  }
  async function del(kind: string, rowId: string) {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/compliance/${assessmentId}/data-flow?kind=${kind}&rowId=${rowId}`,
        {
          method: "DELETE",
          credentials: "include",
          headers: csrfHeaders(),
        },
      );
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        toast.error(j.error ?? `Failed (${res.status})`);
        return;
      }
      await reload();
    } finally {
      setBusy(false);
    }
  }

  // Derive which storages each source is linked to
  const linkedStorageIds = (sourceId: string) =>
    new Set(
      links.filter((l) => l.sourceId === sourceId).map((l) => l.storageId),
    );
  const linkedSourceIds = (storageId: string) =>
    new Set(
      links.filter((l) => l.storageId === storageId).map((l) => l.sourceId),
    );

  return (
    <div className="space-y-6">
      {/* Diagram */}
      <Card>
        <div className="flex items-center justify-between">
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            Data flow
          </p>
          <span className="text-muted-foreground text-xs">
            {sources.length} source{sources.length !== 1 ? "s" : ""} ·{" "}
            {storage.length} storage{storage.length !== 1 ? "s" : ""} ·{" "}
            {links.length} link{links.length !== 1 ? "s" : ""}
          </span>
        </div>
        {sources.length === 0 && storage.length === 0 ? (
          <p className="text-muted-foreground mt-2 text-xs">
            Add sources and storage, then link them to see the flow.
          </p>
        ) : (
          <div className="mt-2 overflow-x-auto py-1">
            <FlowDiagram sources={sources} storage={storage} links={links} />
          </div>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Sources */}
        <Card padded={false} className="overflow-hidden">
          <div className="border-border border-b px-4 py-2 text-sm font-semibold">
            Sources
          </div>
          {sources.length === 0 ? (
            <p className="text-muted-foreground px-4 py-4 text-xs">
              No sources yet. Add one below.
            </p>
          ) : (
            <ul className="divide-border divide-y">
              {sources.map((s, i) => {
                const linked = linkedStorageIds(s.id);
                return (
                  <li key={s.id} className="px-4 py-2.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <span
                          className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: sourceColor(i) }}
                          aria-hidden="true"
                        />
                        {s.name}{" "}
                        <span className="text-muted-foreground">
                          · {s.type}
                        </span>
                        {storage.length > 0 && linked.size === 0 && (
                          <span className="bg-warning/15 text-warning rounded-full px-1.5 py-0.5 text-[10px] font-semibold">
                            Unmapped
                          </span>
                        )}
                      </span>
                      <button
                        onClick={() => del("source", s.id)}
                        disabled={busy}
                        className="text-muted-foreground hover:text-danger disabled:opacity-50"
                        aria-label="Delete source"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {s.dataCategories.length > 0 && (
                      <p className="text-muted-foreground mt-0.5 text-xs">
                        {s.dataCategories.join(", ")}
                      </p>
                    )}
                    {storage.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {storage.map((st) => (
                          <button
                            key={st.id}
                            onClick={() => toggleLink(s.id, st.id)}
                            disabled={busy}
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-xs transition",
                              linked.has(st.id)
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border text-muted-foreground hover:border-primary/50",
                            )}
                            title={
                              linked.has(st.id)
                                ? `Unlink from ${st.name}`
                                : `Link to ${st.name}`
                            }
                          >
                            {st.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <div className="border-border flex flex-wrap items-end gap-2 border-t p-3">
            <select
              value={srcType}
              onChange={(e) => setSrcType(e.target.value)}
              disabled={busy}
              className="border-border bg-card rounded-btn h-9 border px-2 text-sm disabled:opacity-50"
            >
              {[
                "website",
                "app",
                "crm",
                "hrms",
                "erp",
                "call_center",
                "email",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <Input
              placeholder="Source name"
              value={srcName}
              onChange={(e) => setSrcName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addSource()}
              disabled={busy}
              className="w-36"
            />
            <Input
              placeholder="Data categories (optional)"
              value={srcCats}
              onChange={(e) => setSrcCats(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addSource()}
              disabled={busy}
              className="w-44"
              title="Comma-separated personal-data categories, e.g. Name, Email, PAN"
            />
            <Button
              size="sm"
              onClick={addSource}
              disabled={busy || !srcName.trim()}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </Card>

        {/* Storage */}
        <Card padded={false} className="overflow-hidden">
          <div className="border-border border-b px-4 py-2 text-sm font-semibold">
            Storage
          </div>
          {storage.length === 0 ? (
            <p className="text-muted-foreground px-4 py-4 text-xs">
              No storage yet. Add one below.
            </p>
          ) : (
            <ul className="divide-border divide-y">
              {storage.map((s) => {
                const linked = linkedSourceIds(s.id);
                return (
                  <li key={s.id} className="px-4 py-2.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="flex flex-wrap items-center gap-2">
                        <span>
                          {s.name}{" "}
                          <span className="text-muted-foreground">
                            · {s.type}
                            {s.location ? ` · ${s.location}` : ""}
                          </span>
                        </span>
                        {isCrossBorder(s.location) && (
                          <span className="bg-danger/15 text-danger rounded-full px-1.5 py-0.5 text-[10px] font-semibold">
                            Cross-border
                          </span>
                        )}
                        {sources.length > 0 && linked.size === 0 && (
                          <span className="bg-warning/15 text-warning rounded-full px-1.5 py-0.5 text-[10px] font-semibold">
                            Unmapped
                          </span>
                        )}
                      </span>
                      <button
                        onClick={() => del("storage", s.id)}
                        disabled={busy}
                        className="text-muted-foreground hover:text-danger disabled:opacity-50"
                        aria-label="Delete storage"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {sources.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {sources.map((src) => (
                          <span
                            key={src.id}
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-xs",
                              linked.has(src.id)
                                ? "border-primary/30 bg-primary/5 text-primary/70"
                                : "border-border/50 text-muted-foreground/50",
                            )}
                          >
                            {src.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <div className="border-border flex flex-wrap items-end gap-2 border-t p-3">
            <select
              value={stType}
              onChange={(e) => setStType(e.target.value)}
              disabled={busy}
              className="border-border bg-card rounded-btn h-9 border px-2 text-sm disabled:opacity-50"
            >
              {["aws", "azure", "gcp", "on_prem"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <Input
              placeholder="Storage name"
              value={stName}
              onChange={(e) => setStName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addStorage()}
              disabled={busy}
              className="w-36"
            />
            <Input
              placeholder="Location (e.g. Mumbai, us-east-1)"
              value={stLocation}
              onChange={(e) => setStLocation(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addStorage()}
              disabled={busy}
              className="w-44"
              title="Region/country where data is stored — flags cross-border if outside India"
            />
            <Button
              size="sm"
              onClick={addStorage}
              disabled={busy || !stName.trim()}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}

// Hand-rolled SVG node/edge diagram (no charting library): source nodes (left)
// flow into linked storage nodes (right) via bezier edges.
function FlowDiagram({
  sources,
  storage,
  links,
}: {
  sources: Source[];
  storage: Storage[];
  links: Link[];
}) {
  const NODE_W = 95;
  const NODE_H = 24;
  const GAP = 10;
  const PAD = 4;
  const W = 300;

  // Build adjacency: sourceId -> storage indices
  const srcIdx = (id: string) => sources.findIndex((s) => s.id === id);
  const stoIdx = (id: string) => storage.findIndex((s) => s.id === id);

  const linkedSrcs = new Set<number>();
  const linkedStos = new Set<number>();
  const adj = new Map<number, number[]>();

  for (const l of links) {
    const si = srcIdx(l.sourceId);
    const ti = stoIdx(l.storageId);
    if (si < 0 || ti < 0) continue;
    linkedSrcs.add(si);
    linkedStos.add(ti);
    if (!adj.has(si)) adj.set(si, []);
    adj.get(si)!.push(ti);
  }

  const rows = Math.max(sources.length, storage.length, 1);
  const H = rows * (NODE_H + GAP) - GAP + PAD * 2;
  const leftX = PAD;
  const rightX = W - NODE_W - PAD;
  const colY = (i: number, count: number) => {
    const colH = count * (NODE_H + GAP) - GAP;
    return (H - colH) / 2 + i * (NODE_H + GAP);
  };

  return (
    <div>
      {/* Legend */}
      <div className="mb-1 flex items-center gap-2 text-[9px]">
        <span className="flex items-center gap-1">
          <span className="bg-primary/20 inline-block h-1.5 w-1.5 rounded-sm" />
          Source
        </span>
        <span className="flex items-center gap-1">
          <span className="bg-accent/20 inline-block h-1.5 w-1.5 rounded-sm" />
          Storage
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-0 w-2.5 border-t-[1px] border-current" />
          Link
        </span>
      </div>
      {sources.length > 0 && storage.length > 0 && adj.size === 0 ? (
        <p className="text-muted-foreground py-4 text-center text-xs">
          Click source tags in the lists below to connect them to storage.
        </p>
      ) : null}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        style={{ minWidth: 240, aspectRatio: `${W}/${H}` }}
        role="img"
        aria-label="Data flow diagram"
      >
        <defs>
          <linearGradient id="srcGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--accent)" />
            <stop offset="100%" stopColor="var(--accent-foreground)" />
          </linearGradient>
          <linearGradient id="stGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--primary)" />
            <stop offset="100%" stopColor="var(--primary-foreground)" />
          </linearGradient>
          {sources.map((s, i) => (
            <marker
              key={`arrow-${s.id}`}
              id={`arrow-${i}`}
              markerWidth="4"
              markerHeight="4"
              refX="3"
              refY="2"
              orient="auto"
            >
              <path d="M0,0 L4,2 L0,4 Z" fill={sourceColor(i)} />
            </marker>
          ))}
        </defs>
        {/* edges */}
        {Array.from(adj.entries()).map(([si, targets]) =>
          targets.map((ti) => {
            const y1 = colY(si, sources.length) + NODE_H / 2;
            const y2 = colY(ti, storage.length) + NODE_H / 2;
            const x1 = leftX + NODE_W;
            const x2 = rightX;
            const mx = (x1 + x2) / 2;
            return (
              <path
                key={`e-${si}-${ti}`}
                d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`}
                fill="none"
                stroke={sourceColor(si)}
                strokeWidth={1}
                strokeOpacity={0.85}
                markerEnd={`url(#arrow-${si})`}
              />
            );
          }),
        )}
        {/* source nodes */}
        {sources.map((s, i) => {
          const x = leftX;
          const y = colY(i, sources.length);
          const isLinked = linkedSrcs.has(i);
          return (
            <g key={`s${s.id}`}>
              <rect
                x={x}
                y={y}
                width={NODE_W}
                height={NODE_H}
                rx={8}
                style={{
                  fill: isLinked ? "var(--card)" : "var(--muted)",
                  stroke: "var(--border)",
                  opacity: isLinked ? 1 : 0.45,
                }}
                strokeWidth={1}
              />
              <rect
                x={x}
                y={y}
                width={2}
                height={NODE_H}
                rx={1}
                fill={sourceColor(i)}
              />
              <text
                x={x + 6}
                y={y + NODE_H / 2}
                fontSize={6}
                fontWeight={700}
                fill={sourceColor(i)}
                textAnchor="start"
              >
                {(SOURCE_LABEL[s.type] ?? s.type).toUpperCase()}
              </text>
              <text
                x={x + 6}
                y={y + NODE_H / 2 + 7}
                fontSize={6}
                fontWeight={500}
                fill="var(--muted-foreground)"
                textAnchor="start"
              >
                {truncate(s.name, 16)}
              </text>
            </g>
          );
        })}
        {/* storage nodes */}
        {storage.map((s, j) => {
          const x = rightX;
          const y = colY(j, storage.length);
          const isLinked = linkedStos.has(j);
          return (
            <g key={`t${s.id}`}>
              <rect
                x={x}
                y={y}
                width={NODE_W}
                height={NODE_H}
                rx={8}
                style={{
                  fill: isLinked ? "var(--card)" : "var(--muted)",
                  stroke: "var(--border)",
                  opacity: isLinked ? 1 : 0.45,
                }}
                strokeWidth={1}
              />
              <rect
                x={x}
                y={y}
                width={2}
                height={NODE_H}
                rx={1}
                fill="url(#stGrad)"
              />
              <text
                x={x + 6}
                y={y + NODE_H / 2}
                fontSize={6}
                fontWeight={700}
                fill="var(--primary)"
                textAnchor="start"
              >
                {(STORAGE_LABEL[s.type] ?? s.type).toUpperCase()}
              </text>
              <text
                x={x + 6}
                y={y + NODE_H / 2 + 7}
                fontSize={6}
                fontWeight={500}
                fill="var(--muted-foreground)"
                textAnchor="start"
              >
                {truncate(s.name, 16)}
              </text>
              {isCrossBorder(s.location) && (
                <circle
                  cx={x + NODE_W - 6}
                  cy={y + 6}
                  r={3}
                  fill="var(--danger)"
                  stroke="var(--card)"
                  strokeWidth={1.5}
                >
                  <title>Cross-border transfer — stored outside India</title>
                </circle>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

// ── Domains ──────────────────────────────────────────────────
function Domains({ assessmentId }: { assessmentId: string }) {
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {DOMAINS.map((d) => (
        <DomainCard key={d.key} assessmentId={assessmentId} domain={d} />
      ))}
    </div>
  );
}
function DomainCard({
  assessmentId,
  domain,
}: {
  assessmentId: string;
  domain: (typeof DOMAINS)[number];
}) {
  const [responses, setResponses] = useState<Record<string, number>>({});
  const [score, setScore] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/compliance/${assessmentId}/domain/${domain.key}`)
      .then((r) => r.json())
      .then((d) => {
        setResponses(d.responses ?? {});
        setScore(d.maturityScore ?? null);
      })
      .catch((e) => console.error(e));
  }, [assessmentId, domain.key]);

  async function save() {
    setBusy(true);
    try {
      const r = await fetch(
        `/api/compliance/${assessmentId}/domain/${domain.key}`,
        {
          method: "PUT",
          credentials: "include",
          headers: { "content-type": "application/json", ...csrfHeaders() },
          body: JSON.stringify({ responses }),
        },
      );
      const d = await r.json();
      setScore(d.maturityScore);
      toast.success(`${domain.title}: ${d.maturityScore}%`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col">
      <div className="flex items-center justify-between">
        <h3 className="font-bold">{domain.title}</h3>
        {score !== null && <Badge variant="default">{score}%</Badge>}
      </div>
      <div className="mt-3 flex-1 space-y-3">
        {domain.questions.map((q) => (
          <div key={q.id}>
            <p className="text-sm">{q.text}</p>
            <div className="mt-1 flex gap-1">
              {[
                { v: 0, l: "No" },
                { v: 1, l: "Partial" },
                { v: 2, l: "Yes" },
              ].map((o) => (
                <button
                  key={o.v}
                  type="button"
                  onClick={() => setResponses((s) => ({ ...s, [q.id]: o.v }))}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs font-semibold transition",
                    responses[q.id] === o.v
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border",
                  )}
                >
                  {o.l}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Button size="sm" className="mt-4" onClick={save} disabled={busy}>
        Save & score
      </Button>
    </Card>
  );
}

// ── Maturity radar ───────────────────────────────────────────
function MaturityView({ maturity }: { maturity: Maturity }) {
  if (!maturity)
    return (
      <Card>
        <p className="text-muted-foreground text-sm">No data.</p>
      </Card>
    );
  const dims = maturity.byDimension;
  const n = Math.max(3, dims.length);
  const size = 320;
  const cx = size / 2,
    cy = size / 2,
    r = size / 2 - 40;
  const pt = (i: number, frac: number) => {
    const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
    return [cx + Math.cos(ang) * r * frac, cy + Math.sin(ang) * r * frac];
  };
  const poly = dims
    .map((d, i) => pt(i, Math.max(0.05, d.score / 100)).join(","))
    .join(" ");

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card>
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          Privacy maturity
        </p>
        <p className="mt-2 text-2xl font-extrabold">
          {MATURITY_LABEL[maturity.currentLevel]}
        </p>
        <p className="text-muted-foreground text-sm">
          Target {MATURITY_LABEL[maturity.targetLevel]} · ~
          {maturity.estimatedEffortMonths} months
        </p>
        <div className="mt-4 space-y-2">
          {dims.map((d) => (
            <div key={d.name}>
              <div className="flex justify-between text-sm">
                <span>{d.name}</span>
                <span className="font-semibold">{d.score}%</span>
              </div>
              <div className="bg-muted mt-1 h-1.5 rounded-full">
                <div
                  className="bg-primary h-full rounded-full"
                  style={{ width: `${d.score}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </Card>
      <Card className="grid place-items-center">
        <svg width={size} height={size}>
          {[0.25, 0.5, 0.75, 1].map((f) => (
            <polygon
              key={f}
              points={Array.from({ length: n }, (_, i) =>
                pt(i, f).join(","),
              ).join(" ")}
              fill="none"
              stroke="var(--color-border)"
              strokeWidth={1}
            />
          ))}
          <polygon
            points={poly}
            fill="var(--color-primary)"
            fillOpacity={0.25}
            stroke="var(--color-primary)"
            strokeWidth={2}
          />
        </svg>
      </Card>
    </div>
  );
}

// ── Heat map ─────────────────────────────────────────────────
function HeatMap({
  heatMap,
}: {
  heatMap: { levels: RiskRating[]; impacts: RiskRating[]; cells: HeatCell[] };
}) {
  const [sel, setSel] = useState<HeatCell | null>(null);
  const cell = (l: RiskRating, im: RiskRating) =>
    heatMap.cells.find((c) => c.likelihood === l && c.impact === im)!;

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card>
        <p className="text-muted-foreground mb-3 text-xs font-bold tracking-wide uppercase">
          Likelihood × Impact
        </p>
        <div className="flex">
          <div className="mr-2 flex flex-col justify-around text-xs font-semibold">
            {heatMap.levels.map((l) => (
              <span key={l} className="capitalize">
                {l}
              </span>
            ))}
          </div>
          <div className="flex-1">
            <div className="grid grid-cols-3 gap-1.5">
              {heatMap.levels.map((l) =>
                heatMap.impacts.map((im) => {
                  const c = cell(l, im);
                  return (
                    <button
                      key={`${l}:${im}`}
                      onClick={() => setSel(c)}
                      className={cn(
                        "rounded-btn aspect-square text-lg font-extrabold transition hover:opacity-80",
                        ZONE_BG[c.zone],
                      )}
                    >
                      {c.controls.length || ""}
                    </button>
                  );
                }),
              )}
            </div>
            <div className="text-muted-foreground mt-1 grid grid-cols-3 gap-1.5 text-center text-xs font-semibold">
              {heatMap.impacts.map((im) => (
                <span key={im} className="capitalize">
                  {im}
                </span>
              ))}
            </div>
            <p className="text-muted-foreground mt-1 text-center text-xs">
              Impact →
            </p>
          </div>
        </div>
      </Card>
      <Card>
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          {sel
            ? `${sel.likelihood}/${sel.impact} — ${sel.controls.length} control(s)`
            : "Select a cell"}
        </p>
        {sel && sel.controls.length > 0 ? (
          <ul className="mt-3 space-y-1.5 text-sm">
            {sel.controls.map((c) => (
              <li key={c} className="flex items-center gap-2">
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    sel.zone === "high"
                      ? "bg-danger"
                      : sel.zone === "med"
                        ? "bg-warning"
                        : "bg-success",
                  )}
                />
                {c}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground mt-3 text-sm">
            Click a heat-map cell to list its controls.
          </p>
        )}
      </Card>
    </div>
  );
}

function T({
  on,
  go,
  icon,
  children,
}: {
  on: boolean;
  go: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={go}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm font-semibold transition",
        on
          ? "border-primary text-primary"
          : "text-muted-foreground hover:text-foreground border-transparent",
      )}
    >
      {icon}
      {children}
    </button>
  );
}
