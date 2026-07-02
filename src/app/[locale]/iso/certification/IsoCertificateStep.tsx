"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import { Award } from "lucide-react";
import { IsoCertificationForm } from "./IsoCertificationForm";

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

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-text-tertiary text-[10.5px] font-semibold tracking-wide uppercase">
        {label}
      </div>
      <div className="mt-0.5 text-sm">{value}</div>
    </div>
  );
}

/**
 * Step 3 of the certification path. Shows the certificate record summary and
 * opens the full lifecycle/certificate form in a right-side drawer. Styled as a
 * "locked" step until the Stage 2 audit is passed, but the editor stays usable
 * so teams can pre-record their certification body and audit schedule.
 */
export function IsoCertificateStep({
  initial,
  certified,
  locked,
}: {
  initial: Cert;
  certified: boolean;
  locked: boolean;
}) {
  const [open, setOpen] = useState(false);
  const val = (v: string) => (v && v.trim() ? v : "—");

  return (
    <div
      className={`rounded-card flex-1 p-5 ${
        certified
          ? "border-success/50 bg-card border"
          : locked
            ? "border-border bg-surface-muted border border-dashed"
            : "border-border bg-card border"
      }`}
    >
      <div className="flex items-start gap-3">
        <Award
          className={`mt-0.5 h-5 w-5 shrink-0 ${certified ? "text-success" : "text-text-tertiary"}`}
        />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">Certificate issued</div>
          <div className="text-text-tertiary text-xs">
            {certified
              ? "Certificate on record"
              : locked
                ? "Unlocks after the Stage 2 audit is passed"
                : "Record your certificate details"}
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-3">
        <Field label="Certificate no." value={val(initial.certNumber)} />
        <Field label="Body" value={val(initial.certBody)} />
        <Field label="Valid until" value={val(initial.expiresAt)} />
        <div className="ml-auto">
          <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
            {certified ? "Edit" : "Add details"}
          </Button>
        </div>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Certification details"
        title="Certification details"
        subtitle="Lifecycle stage & certificate record"
      >
        <IsoCertificationForm initial={initial} />
      </Drawer>
    </div>
  );
}
