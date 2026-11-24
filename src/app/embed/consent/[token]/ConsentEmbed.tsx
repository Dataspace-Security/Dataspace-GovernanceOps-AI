"use client";

import { useState } from "react";
import { Check, X, ShieldCheck } from "lucide-react";
import { Card, StatusChip } from "@/components/ui";

type Purpose = {
  id: string;
  name: string;
  description: string | null;
  required: boolean;
  noticeBody: string | null;
  noticeVersion: number;
};

export function ConsentEmbed({
  token,
  purposes,
  orgName,
}: {
  token: string;
  purposes: Purpose[];
  orgName: string;
}) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [state, setState] = useState<Record<string, boolean>>({});

  async function set(purposeId: string, granted: boolean) {
    if (!email) {
      alert("Please enter your email first.");
      return;
    }
    setBusy(`${purposeId}:${granted}`);
    try {
      // FE-03 (docs/review/2026-11-22): this widget renders inside a
      // customer's page (third-party iframe), where the double-submit CSRF
      // cookie is unavailable (Safari/iOS/Brave/Incognito block third-party
      // cookies; SameSite=Lax withholds it for cross-site requests). The
      // token-scoped /embed/api/consent route is cookie-free — it
      // authenticates by the share token, is rate-limited per IP and CORS-
      // enabled — so it must be called without any cookie/CSRF header.
      const res = await fetch(`/embed/api/consent/${token}`, {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subjectRef: email, purposeId, granted }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        alert(body.error ?? "Failed to record consent.");
        return;
      }
      setState((s) => ({ ...s, [purposeId]: granted }));
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-5 flex items-center gap-2.5">
        <span className="bg-primary text-primary-foreground grid h-9 w-9 place-items-center rounded-lg">
          <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">
            {orgName} · Consent preferences
          </h1>
          <p className="text-muted-foreground text-xs">
            Grant or withdraw consent at any time under the DPDP Act, 2023.
          </p>
        </div>
      </div>

      <Card>
        <label className="text-sm font-medium">
          Your email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="rounded-btn border-border bg-card placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-ring/30 mt-1.5 w-full border px-3 py-2 text-sm transition outline-none focus-visible:ring-2"
            required
          />
        </label>

        <div className="mt-4 space-y-2.5">
          {purposes.map((p) => {
            const key = p.id;
            const decided = key in state;
            return (
              <div
                key={key}
                className="border-border/60 flex items-center gap-2.5 border-t pt-2.5 first:border-0 first:pt-0"
              >
                <div className="min-w-0 flex-1">
                  <span className="text-sm font-medium">{p.name}</span>
                  {p.required && (
                    <StatusChip tone="risk" className="ml-1.5">
                      Required
                    </StatusChip>
                  )}
                  {p.description && (
                    <p className="text-muted-foreground mt-0.5 text-xs">
                      {p.description}
                    </p>
                  )}
                  {decided && (
                    <p
                      className={`mt-0.5 text-xs ${state[key] ? "text-green-600" : "text-orange-600"}`}
                    >
                      {state[key] ? "✓ Granted" : "✗ Withdrawn"}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => set(p.id, true)}
                  disabled={busy !== null}
                  className="bg-primary text-primary-foreground inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold disabled:opacity-50"
                >
                  <Check className="h-3 w-3" /> Grant
                </button>
                <button
                  type="button"
                  onClick={() => set(p.id, false)}
                  disabled={busy !== null || p.required}
                  className="border-border inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold disabled:opacity-40"
                >
                  <X className="h-3 w-3" /> Withdraw
                </button>
              </div>
            );
          })}
          {purposes.length === 0 && (
            <p className="text-muted-foreground text-sm">
              No consent purposes are currently published.
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}
