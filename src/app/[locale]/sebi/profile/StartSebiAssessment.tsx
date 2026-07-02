"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui";

/**
 * Start (or resume) the org's graded SEBI CSCRF assessment, then jump straight
 * into the assessment workspace. Shown once an RE profile exists.
 */
export function StartSebiAssessment({ hasProfile }: { hasProfile: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  function start() {
    setBusy(true);
    // The SEBI assessment renders in place under /sebi (keeps the SEBI nav);
    // the page resolves/creates the graded assessment server-side.
    router.push("/sebi/assessment");
  }

  if (!hasProfile) return null;

  return (
    <div className="border-border bg-card rounded-card mt-8 border p-5">
      <p className="font-semibold">SEBI CSCRF assessment</p>
      <p className="text-muted-foreground mt-1 text-sm">
        Start or resume your CSCRF assessment. It is scoped to the standards in
        your RE category — answer once and track readiness across the seven
        CSCRF functions.
      </p>
      <Button className="mt-3" onClick={start} disabled={busy}>
        {busy ? "Preparing…" : "Start / resume assessment"}
      </Button>
    </div>
  );
}
