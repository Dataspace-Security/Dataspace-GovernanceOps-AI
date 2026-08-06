"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button, StatusChip } from "@/components/ui";
import type {
  ReCategoryMeta,
  CategoryScopeSummary,
  SebiReCategory,
} from "@/lib/sebi/profile";
import { csrfHeaders } from "@/lib/csrf";

type ReType = { key: string; label: string };
type Initial = {
  reType: string;
  reCategory: string;
  categorySource: string;
  notes: string;
};

export function SebiProfileWizard({
  reTypes,
  categories,
  summaries,
  isAdmin,
  initial,
}: {
  reTypes: ReType[];
  categories: ReCategoryMeta[];
  summaries: CategoryScopeSummary[];
  isAdmin: boolean;
  initial: Initial | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [reType, setReType] = useState(initial?.reType ?? reTypes[0].key);
  const [reCategory, setReCategory] = useState<SebiReCategory>(
    (initial?.reCategory as SebiReCategory) ?? categories[0].key,
  );
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [override, setOverride] = useState(false);

  const summaryFor = (key: SebiReCategory) =>
    summaries.find((s) => s.category === key);

  async function save() {
    setBusy(true);
    try {
      const res = await fetch("/api/sebi/profile", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          reType,
          reCategory,
          notes: notes || undefined,
          override: override && isAdmin ? true : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed to save");
      toast.success(
        data.categorySource === "admin_override"
          ? "Profile saved (admin override)"
          : "Profile saved",
      );
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 flex max-w-3xl flex-col gap-6">
      {initial && (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">
            Current category source:
          </span>
          <StatusChip
            tone={initial.categorySource === "admin_override" ? "idle" : "ok"}
          >
            {initial.categorySource === "admin_override"
              ? "Admin override"
              : "Self-declared"}
          </StatusChip>
        </div>
      )}

      {/* RE type */}
      <label className="flex flex-col gap-1 text-sm font-medium">
        Regulated Entity type
        <select
          value={reType}
          onChange={(e) => setReType(e.target.value)}
          className="border-border bg-card max-w-md rounded-md border px-3 py-2 text-sm"
        >
          {reTypes.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </select>
      </label>

      {/* RE category radio cards */}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">
          CSCRF classification (RE category)
        </legend>
        {categories.map((c) => {
          const s = summaryFor(c.key);
          const selected = reCategory === c.key;
          return (
            <label
              key={c.key}
              className={`rounded-card flex cursor-pointer items-start gap-3 border p-3 transition-colors ${
                selected
                  ? "border-primary bg-primary/5"
                  : "border-border hover:bg-muted"
              }`}
            >
              <input
                type="radio"
                name="reCategory"
                value={c.key}
                checked={selected}
                onChange={() => setReCategory(c.key)}
                className="mt-1"
              />
              <span className="flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{c.label}</span>
                  {s && (
                    <StatusChip tone={selected ? "ok" : "idle"}>
                      {s.inScope}/{s.total} standards in scope
                    </StatusChip>
                  )}
                </span>
                <span className="text-muted-foreground mt-1 block text-sm">
                  {c.description}
                </span>
              </span>
            </label>
          );
        })}
        <p className="text-text-tertiary mt-1 text-xs">
          Graded scope is indicative (criticality-tiered). Confirm against the
          official SEBI CSCRF category-applicability annexures before relying on
          it for filing.
        </p>
      </fieldset>

      {/* Notes */}
      <label className="flex flex-col gap-1 text-sm font-medium">
        Sizing rationale / notes (optional)
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="e.g. number of registered clients, AUM, annual turnover that justifies the category"
          className="border-border bg-card rounded-md border px-3 py-2 text-sm"
        />
      </label>

      {isAdmin && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={override}
            onChange={(e) => setOverride(e.target.checked)}
          />
          Record this as an <strong>admin override</strong> of the self-declared
          category
        </label>
      )}

      <div>
        <Button onClick={save} disabled={busy}>
          {busy ? "Saving…" : initial ? "Update profile" : "Save profile"}
        </Button>
      </div>
    </div>
  );
}
