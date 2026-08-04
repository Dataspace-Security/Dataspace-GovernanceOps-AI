"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { UserPlus, Check, KeyRound } from "lucide-react";
import { Button, Input, StatusChip } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { csrfHeaders } from "@/lib/csrf";
import { Credential } from "./GroupOnboard";

/**
 * Per-entity access action on the Group cockpit. No franchise login yet →
 * "Invite admin" (creates the first ADMIN). Already has one → "Reset password"
 * re-issues a one-time temp password (there's no email-based self-reset).
 */
export function EntityAdminInvite({
  orgId,
  orgName,
  hasAdmin,
  adminEmail,
}: {
  orgId: string;
  orgName: string;
  hasAdmin: boolean;
  adminEmail: string | null;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(hasAdmin ? (adminEmail ?? "") : "");
  const [busy, setBusy] = useState(false);
  const [invited, setInvited] = useState<{
    email: string;
    tempPassword: string;
  } | null>(null);

  async function submit() {
    if (!email.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/group/entities/${orgId}/admin`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "");
      toast.success(
        data.mode === "reset"
          ? `Password re-issued for ${orgName}`
          : `Admin login created for ${orgName}`,
      );
      if (data.admin) setInvited(data.admin);
      router.refresh();
    } catch (e) {
      toast.error(
        e instanceof Error && e.message
          ? e.message
          : "Could not update access.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (invited) return <Credential invited={invited} />;

  const reset = hasAdmin;
  const Icon = reset ? KeyRound : UserPlus;

  return (
    <details className="relative">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-xs font-semibold [&::-webkit-details-marker]:hidden">
        {reset ? (
          <StatusChip tone="ok">
            <Check className="mr-1 inline h-3 w-3" />
            Has login
          </StatusChip>
        ) : (
          <span className="text-primary inline-flex items-center gap-1">
            <UserPlus className="h-3.5 w-3.5" /> Invite admin
          </span>
        )}
      </summary>
      <div className="rounded-card border-border bg-card mt-2 w-64 border p-3">
        <p className="text-xs font-medium">
          {reset ? `Re-issue ${orgName} password` : `Give ${orgName} a login`}
        </p>
        <Input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Franchise admin email"
          type="email"
          className="mt-2 w-full"
          readOnly={reset}
        />
        <Button
          onClick={submit}
          disabled={busy}
          className="mt-2 h-9 w-full px-3"
        >
          <Icon className="h-3.5 w-3.5" />{" "}
          {busy
            ? reset
              ? "Resetting…"
              : "Inviting…"
            : reset
              ? "Reset password"
              : "Invite"}
        </Button>
      </div>
    </details>
  );
}
