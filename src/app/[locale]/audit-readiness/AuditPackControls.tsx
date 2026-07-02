"use client";

import { useState } from "react";
import { FileDown, Package } from "lucide-react";

const FRAMEWORKS = [
  { key: "", label: "All frameworks" },
  { key: "dpdp", label: "DPDP" },
] as const;

/**
 * Audit-pack download controls: pick a framework + optional date range, then
 * download the scoped PDF or the ZIP bundle. Pure client-side query-string
 * composition over the /api/audit-pack.{pdf,zip} routes (S34).
 */
export function AuditPackControls() {
  const [framework, setFramework] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const qs = () => {
    const p = new URLSearchParams();
    if (framework) p.set("framework", framework);
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    const s = p.toString();
    return s ? `?${s}` : "";
  };

  const field = "rounded-btn border-border bg-card h-9 border px-2.5 text-sm";

  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1">
        <span className="text-text-tertiary text-[11px] font-semibold tracking-wide uppercase">
          Framework
        </span>
        <select
          aria-label="Framework"
          value={framework}
          onChange={(e) => setFramework(e.target.value)}
          className={field}
        >
          {FRAMEWORKS.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-text-tertiary text-[11px] font-semibold tracking-wide uppercase">
          From
        </span>
        <input
          type="date"
          aria-label="Activity from"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className={field}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-text-tertiary text-[11px] font-semibold tracking-wide uppercase">
          To
        </span>
        <input
          type="date"
          aria-label="Activity to"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className={field}
        />
      </label>
      <a
        href={`/api/audit-pack.pdf${qs()}`}
        className="rounded-btn bg-primary text-primary-foreground hover:bg-primary-hover inline-flex h-9 items-center gap-1.5 px-4 text-sm font-semibold"
      >
        <FileDown className="h-4 w-4" aria-hidden="true" />
        Generate audit pack
      </a>
      <a
        href={`/api/audit-pack.zip${qs()}`}
        className="rounded-btn border-border hover:bg-surface-muted inline-flex h-9 items-center gap-1.5 border px-4 text-sm font-semibold"
      >
        <Package className="h-4 w-4" aria-hidden="true" />
        Download ZIP
      </a>
    </div>
  );
}
