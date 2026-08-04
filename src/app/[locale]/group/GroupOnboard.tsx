"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Plus, Copy } from "lucide-react";
import { Button, Input, StatusChip } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { csrfHeaders } from "@/lib/csrf";

/**
 * Header-mounted entity-capacity meter + "Add franchise entity" disclosure for
 * the Group cockpit (Option B). Mirrors ConsultantOnboard. Provisioning is the
 * one write path: it creates a brand-billed sub-tenant org + an engagement, and
 * (optionally) a first franchise ADMIN so they can self-serve the checklist.
 */
export function GroupOnboard({
  cap,
  current,
}: {
  cap: number;
  current: number;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [invited, setInvited] = useState<{
    email: string;
    tempPassword: string;
  } | null>(null);

  const atCapacity = current >= cap;
  const ratio = cap > 0 ? current / cap : 0;
  const tone = atCapacity ? "bad" : ratio >= 0.8 ? "risk" : "ok";

  async function addEntity() {
    if (!name.trim() || atCapacity) return;
    setBusy(true);
    setInvited(null);
    try {
      const res = await fetch("/api/group/entities", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          name,
          ...(billingEmail.trim() ? { billingEmail: billingEmail.trim() } : {}),
          ...(adminEmail.trim() ? { adminEmail: adminEmail.trim() } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "");
      toast.success("Franchise entity added to your group");
      setName("");
      setBillingEmail("");
      setAdminEmail("");
      if (data.admin) setInvited(data.admin);
      router.refresh();
    } catch (e) {
      toast.error(
        e instanceof Error && e.message ? e.message : "Could not add entity.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {/* Entity-capacity meter */}
      <div className="border-border rounded-card flex items-center gap-3 border px-4 py-2">
        <div>
          <p className="text-text-tertiary text-[10px] font-semibold tracking-wide uppercase">
            Entities
          </p>
          <p className="text-foreground text-sm font-semibold tabular-nums">
            {current} / {cap}
          </p>
        </div>
        <StatusChip tone={tone}>
          {atCapacity
            ? "At capacity"
            : ratio >= 0.8
              ? "Near limit"
              : "Capacity"}
        </StatusChip>
      </div>

      {/* Add-entity disclosure (overlay; doesn't push content down) */}
      <details className="relative">
        <summary
          aria-disabled={atCapacity}
          className="bg-primary text-primary-foreground rounded-btn hover:bg-primary-hover flex h-11 cursor-pointer list-none items-center gap-2 px-5 text-sm font-medium select-none aria-disabled:pointer-events-none aria-disabled:opacity-50 [&::-webkit-details-marker]:hidden"
        >
          <Plus className="h-4 w-4" /> Add franchise entity
        </summary>
        <div className="rounded-card border-border bg-card shadow-lift absolute right-0 z-30 mt-2 w-80 border p-4">
          <p className="text-sm font-medium">
            Provision a franchise sub-tenant
          </p>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Creates the franchise org on a brand-billed plan and links it to
            your group for read-only oversight.
          </p>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Franchise organisation name"
            className="mt-3 w-full"
            disabled={atCapacity}
          />
          <Input
            value={billingEmail}
            onChange={(e) => setBillingEmail(e.target.value)}
            placeholder="Franchise contact email (optional)"
            type="email"
            className="mt-2 w-full"
            disabled={atCapacity}
          />
          <Input
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
            placeholder="Franchise admin login email (optional)"
            type="email"
            className="mt-2 w-full"
            disabled={atCapacity}
          />
          <p className="text-text-tertiary mt-1 text-[11px]">
            Adds a login so the franchise can run its own DPDP checklist.
          </p>
          <Button
            onClick={addEntity}
            disabled={busy || atCapacity}
            className="mt-3 w-full"
          >
            <Plus className="h-4 w-4" /> {busy ? "Adding…" : "Add entity"}
          </Button>
          {invited && <Credential invited={invited} />}
          {atCapacity && (
            <p className="text-muted-foreground mt-2 text-xs">
              You&apos;ve reached your entity limit. Contact sales to raise it.
            </p>
          )}
        </div>
      </details>
    </div>
  );
}

/** One-time credential panel — shown once after an invite; copy + pass on. */
export function Credential({
  invited,
}: {
  invited: { email: string; tempPassword: string };
}) {
  // No email is sent — the brand hands these to the franchise out-of-band.
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const loginUrl = `${origin}/en/login`;
  const inviteText =
    `Sign in to your DPDP workspace:\n` +
    `${loginUrl}\n` +
    `Email: ${invited.email}\n` +
    `Temporary password: ${invited.tempPassword}\n` +
    `(Change it after your first sign-in.)`;

  return (
    <div className="border-border bg-surface-muted rounded-card mt-3 border p-3">
      <p className="text-xs font-semibold">Franchise admin login ready</p>
      <p className="text-muted-foreground mt-0.5 text-[11px]">
        No email is sent — copy and send these to the franchise. The temporary
        password isn&apos;t shown again (re-issue it from this row if lost).
      </p>
      <dl className="mt-2 space-y-1 text-xs">
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Login URL</dt>
          <dd className="font-medium break-all">{loginUrl}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Email</dt>
          <dd className="font-medium break-all">{invited.email}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted-foreground">Temp password</dt>
          <dd>
            <code className="font-mono">{invited.tempPassword}</code>
          </dd>
        </div>
      </dl>
      <button
        type="button"
        onClick={() => {
          navigator.clipboard
            ?.writeText(inviteText)
            .then(() => toast.success("Invite copied — paste & send"))
            .catch(() => {});
        }}
        className="text-primary mt-2 inline-flex items-center gap-1.5 text-xs font-semibold"
      >
        <Copy className="h-3.5 w-3.5" /> Copy sign-in invite
      </button>
    </div>
  );
}
