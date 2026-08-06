"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";
import { Button, Input, StatusChip } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { csrfHeaders } from "@/lib/csrf";

/**
 * Header-mounted capacity meter + "Add client" disclosure for the consultant
 * workspace (S43 redesign). Decomposed out of the old ConsultantCockpit so the
 * client list can render server-side; this component owns only the onboard form
 * + capacity chip.
 */
export function ConsultantOnboard({
  capacity,
}: {
  capacity: { activeClients: number; maxClients: number | null };
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const { activeClients, maxClients } = capacity;
  const atCapacity = maxClients !== null && activeClients >= maxClients;
  const ratio =
    maxClients !== null && maxClients > 0 ? activeClients / maxClients : 0;
  const capacityTone = atCapacity ? "bad" : ratio >= 0.8 ? "risk" : "ok";

  async function addClient() {
    if (!name.trim() || atCapacity) return;
    setBusy(true);
    try {
      const res = await fetch("/api/consultant/clients", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error();
      toast.success("Client onboarded — choose a framework to begin");
      setName("");
      // Take the consultant straight into the new client, where they pick a
      // framework (S43).
      if (data.clientOrgId) {
        router.push(`/consultant/${data.clientOrgId}`);
      } else {
        router.refresh();
      }
    } catch {
      toast.error("Could not add client.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {/* Capacity meter */}
      <div className="border-border rounded-card flex items-center gap-3 border px-4 py-2">
        <div>
          <p className="text-text-tertiary text-[10px] font-semibold tracking-wide uppercase">
            Capacity
          </p>
          <p className="text-foreground text-sm font-semibold tabular-nums">
            {activeClients} / {maxClients ?? "∞"}
          </p>
        </div>
        {maxClients !== null && (
          <StatusChip tone={capacityTone}>
            {atCapacity
              ? "At capacity"
              : ratio >= 0.8
                ? "Near limit"
                : "Capacity"}
          </StatusChip>
        )}
      </div>

      {/* Add-client disclosure (overlay; doesn't push content down) */}
      <details className="relative">
        <summary
          aria-disabled={atCapacity}
          className="bg-primary text-primary-foreground rounded-btn hover:bg-primary-hover flex h-11 cursor-pointer list-none items-center gap-2 px-5 text-sm font-medium select-none aria-disabled:pointer-events-none aria-disabled:opacity-50 [&::-webkit-details-marker]:hidden"
        >
          <Plus className="h-4 w-4" /> Add client
        </summary>
        <div className="rounded-card border-border bg-card shadow-lift absolute right-0 z-30 mt-2 w-80 border p-4">
          <p className="text-sm font-medium">Onboard a new client</p>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Creates the client org and an active engagement.
          </p>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Client organisation name"
            className="mt-3 w-full"
            disabled={atCapacity}
          />
          <Button
            onClick={addClient}
            disabled={busy || atCapacity}
            className="mt-3 w-full"
          >
            <Plus className="h-4 w-4" /> {busy ? "Adding…" : "Add client"}
          </Button>
          {atCapacity && (
            <p className="text-muted-foreground mt-2 text-xs">
              You&apos;ve reached your client limit. Contact your administrator
              to raise it.
            </p>
          )}
        </div>
      </details>
    </div>
  );
}
