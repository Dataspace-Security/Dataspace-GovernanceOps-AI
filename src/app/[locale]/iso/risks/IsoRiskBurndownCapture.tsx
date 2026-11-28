"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui";
import { CameraIcon } from "lucide-react";
import { csrfHeaders } from "@/lib/csrf";

export function IsoRiskBurndownCapture() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function capture() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/risk-burndown", {
        method: "POST",
        headers: csrfHeaders(),
        credentials: "include",
      });
      if (!res.ok) {
        setError("Could not capture snapshot.");
        return;
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Button size="sm" variant="secondary" onClick={capture} disabled={busy}>
        <CameraIcon className="mr-1 h-4 w-4" />
        {busy ? "Capturing…" : "Capture snapshot"}
      </Button>
      {error && <span className="text-danger text-xs">{error}</span>}
    </div>
  );
}
