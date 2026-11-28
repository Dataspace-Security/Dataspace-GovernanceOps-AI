"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { csrfHeaders } from "@/lib/csrf";
import { Button, StatusChip, inputClass } from "@/components/ui";
import { GaugeRing, RailLayout } from "@/components/ui-kit";
import {
  Target,
  Users,
  Building2,
  GitBranch,
  SlidersHorizontal,
  Check,
  FileText,
} from "lucide-react";

type Scope = {
  scope: string;
  interestedParties: string;
  boundaries: string;
  exclusions: string;
  riskMethod: string;
};

const FIELDS: {
  key: keyof Scope;
  label: string;
  hint: string;
  icon: React.ReactNode;
  rows: number;
  placeholder?: string;
  required?: boolean;
}[] = [
  {
    key: "scope",
    label: "ISMS scope statement",
    hint: "The one-paragraph statement an auditor reads first (clause 4.3).",
    icon: <Target className="h-4 w-4" />,
    rows: 4,
    placeholder:
      "e.g. The ISMS covers the design, development and operation of the SaaS platform and supporting corporate IT, at the Bengaluru office and AWS ap-south-1.",
    required: true,
  },
  {
    key: "interestedParties",
    label: "Interested parties & requirements",
    hint: "Customers, regulators, employees, investors — and what they need (clause 4.2).",
    icon: <Users className="h-4 w-4" />,
    rows: 3,
    placeholder: "Customers, regulators, employees, investors…",
  },
  {
    key: "boundaries",
    label: "Boundaries",
    hint: "Sites, systems, networks and organisational units that are in scope.",
    icon: <Building2 className="h-4 w-4" />,
    rows: 3,
  },
  {
    key: "exclusions",
    label: "Exclusions & interfaces",
    hint: "What's out of scope, plus interfaces & dependencies — each with a justification.",
    icon: <GitBranch className="h-4 w-4" />,
    rows: 3,
  },
  {
    key: "riskMethod",
    label: "Risk assessment methodology",
    hint: "How you score and decide to treat risk (clause 6.1.2).",
    icon: <SlidersHorizontal className="h-4 w-4" />,
    rows: 3,
    placeholder:
      "e.g. Asset-based, likelihood × impact on a 1–5 scale; risks above 12 require treatment.",
  },
];

// Reuse the platform input token so placeholder/text/transition stay in lockstep.
const taCls = cn(inputClass, "mt-2");

// Mirror the StatusChip's three states: complete = success, any progress =
// warning, empty = neutral track (the ring is invisible at 0% anyway).
const arcFor = (p: number) =>
  p >= 100 ? "var(--success)" : p > 0 ? "var(--warning)" : "var(--border)";

export function IsoScopeForm({ initial }: { initial: Scope }) {
  const router = useRouter();
  const [v, setV] = useState<Scope>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const field = (k: keyof Scope) => (e: { target: { value: string } }) => {
    setV((s) => ({ ...s, [k]: e.target.value }));
    setSaved(false);
  };

  const filled = FIELDS.filter((f) => v[f.key].trim()).length;
  const pct = Math.round((filled / FIELDS.length) * 100);
  const complete = filled === FIELDS.length;

  async function save() {
    if (!v.scope.trim()) {
      setError("A scope statement is required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/profile", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify(v),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not save the scope.");
        return;
      }
      setSaved(true);
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <RailLayout
      stickyTop="lg:top-[6.75rem]"
      rail={
        <>
          {/* Completeness */}
          <div className="rounded-card border-border bg-card shadow-card flex items-center gap-4 border p-5">
            <GaugeRing pct={pct} size={84} thickness={0.13} arc={arcFor(pct)}>
              <span className="text-lg font-bold tabular-nums">{pct}%</span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Scope completeness</p>
              <p className="text-muted-foreground text-xs">
                {filled} of {FIELDS.length} elements defined
              </p>
              <div className="mt-1.5">
                {complete ? (
                  <StatusChip tone="ok" icon={<Check />}>
                    Scope defined
                  </StatusChip>
                ) : filled === 0 ? (
                  <StatusChip tone="idle">Not started</StatusChip>
                ) : (
                  <StatusChip tone="risk">Draft</StatusChip>
                )}
              </div>
            </div>
          </div>

          {/* Auditor-facing preview of the scope statement */}
          <div className="rounded-card border-border bg-card shadow-card border p-5">
            <p className="text-muted-foreground mb-2 flex items-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase">
              <FileText className="h-3.5 w-3.5" /> Scope statement preview
            </p>
            {v.scope.trim() ? (
              <p className="text-foreground text-sm leading-relaxed break-words whitespace-pre-line">
                {v.scope}
              </p>
            ) : (
              <p className="text-muted-foreground text-sm italic">
                Your scope statement will appear here as auditors and reports
                will see it.
              </p>
            )}
          </div>

          {/* Clause 4.3 checklist */}
          <div className="rounded-card border-border bg-surface-muted border p-5">
            <p className="text-muted-foreground mb-2 text-[11px] font-semibold tracking-wide uppercase">
              What clause 4.3 expects
            </p>
            <ul className="text-muted-foreground flex flex-col gap-1.5 text-xs leading-relaxed">
              <li>
                • Considers the internal &amp; external issues (clause 4.1)
              </li>
              <li>• Considers interested-party requirements (clause 4.2)</li>
              <li>• States interfaces &amp; dependencies with other parties</li>
              <li>• Is documented and available to the auditor</li>
            </ul>
          </div>
        </>
      }
    >
      <div className="rounded-card border-border bg-card shadow-card flex flex-col gap-5 border p-6">
        {FIELDS.map((f) => (
          <div key={f.key}>
            <label
              htmlFor={`scope-${f.key}`}
              className="flex items-center gap-2 text-sm font-semibold"
            >
              <span
                aria-hidden
                className="bg-accent text-primary grid h-7 w-7 shrink-0 place-items-center rounded-lg"
              >
                {f.icon}
              </span>
              {f.label}
              {f.required && (
                <span className="text-danger" aria-hidden>
                  *
                </span>
              )}
            </label>
            <p
              id={`scope-${f.key}-hint`}
              className="text-muted-foreground mt-1 text-xs"
            >
              {f.hint}
            </p>
            <textarea
              id={`scope-${f.key}`}
              value={v[f.key]}
              onChange={field(f.key)}
              rows={f.rows}
              placeholder={f.placeholder}
              required={f.required}
              aria-required={f.required}
              aria-describedby={`scope-${f.key}-hint`}
              className={taCls}
            />
          </div>
        ))}

        {error && <p className="text-danger text-sm">{error}</p>}
        <div className="border-border flex items-center gap-3 border-t pt-4">
          <Button onClick={save} disabled={busy}>
            {busy ? "Saving…" : "Save scope"}
          </Button>
          {saved && (
            <span className="text-success inline-flex items-center gap-1 text-sm">
              <Check className="h-4 w-4" /> Saved
            </span>
          )}
        </div>
      </div>
    </RailLayout>
  );
}
