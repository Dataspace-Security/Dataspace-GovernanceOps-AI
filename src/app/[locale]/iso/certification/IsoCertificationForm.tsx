"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input } from "@/components/ui";
import { ISO_CERT_STAGES, ISO_CERT_STAGE_LABEL } from "@/lib/iso/certification";
import { csrfHeaders } from "@/lib/csrf";

type Cert = {
  stage: string;
  certBody: string;
  leadAuditor: string;
  auditCycle: string;
  certNumber: string;
  certifiedAt: string;
  expiresAt: string;
  nextAuditDate: string;
};

export function IsoCertificationForm({ initial }: { initial: Cert }) {
  const router = useRouter();
  const [v, setV] = useState<Cert>(initial);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof Cert) => (e: { target: { value: string } }) => {
    setV((s) => ({ ...s, [k]: e.target.value }));
    setSaved(false);
  };

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/certification", {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          stage: v.stage,
          certBody: v.certBody || null,
          leadAuditor: v.leadAuditor || null,
          auditCycle: v.auditCycle || null,
          certNumber: v.certNumber || null,
          certifiedAt: v.certifiedAt || null,
          expiresAt: v.expiresAt || null,
          nextAuditDate: v.nextAuditDate || null,
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not save.");
        return;
      }
      setSaved(true);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error.");
    } finally {
      setBusy(false);
    }
  }

  const dateInput =
    "border-border bg-card rounded-btn mt-1 block w-full border px-3 py-2 text-sm";

  return (
    <div className="flex flex-col gap-4">
      <label className="text-sm font-medium">
        Lifecycle stage
        <select value={v.stage} onChange={set("stage")} className={dateInput}>
          {ISO_CERT_STAGES.map((s) => (
            <option key={s} value={s}>
              {ISO_CERT_STAGE_LABEL[s]}
            </option>
          ))}
        </select>
      </label>

      <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
        Certification body register
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Certification body
          <Input
            value={v.certBody}
            onChange={set("certBody")}
            className="mt-1"
          />
        </label>
        <label className="text-sm font-medium">
          Lead auditor
          <Input
            value={v.leadAuditor}
            onChange={set("leadAuditor")}
            className="mt-1"
          />
        </label>
        <label className="text-sm font-medium">
          Audit cycle
          <Input
            value={v.auditCycle}
            onChange={set("auditCycle")}
            placeholder="2026–2029 (3-yr)"
            className="mt-1"
          />
        </label>
        <label className="text-sm font-medium">
          Certificate number
          <Input
            value={v.certNumber}
            onChange={set("certNumber")}
            className="mt-1"
          />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm font-medium">
          Certified on
          <input
            type="date"
            value={v.certifiedAt}
            onChange={set("certifiedAt")}
            className={dateInput}
          />
        </label>
        <label className="text-sm font-medium">
          Expires
          <input
            type="date"
            value={v.expiresAt}
            onChange={set("expiresAt")}
            className={dateInput}
          />
        </label>
        <label className="text-sm font-medium">
          Next audit
          <input
            type="date"
            value={v.nextAuditDate}
            onChange={set("nextAuditDate")}
            className={dateInput}
          />
        </label>
      </div>

      {error && <p className="text-danger text-sm">{error}</p>}
      <div className="flex items-center gap-3">
        <Button onClick={save} disabled={busy}>
          {busy ? "Saving…" : "Save certification"}
        </Button>
        {saved && <span className="text-success text-sm">Saved ✓</span>}
      </div>
    </div>
  );
}
