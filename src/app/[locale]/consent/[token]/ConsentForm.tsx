"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Check, X } from "lucide-react";
import { Card, Input, StatusChip } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";

type Purpose = {
  id: string;
  name: string;
  description: string | null;
  required: boolean;
  noticeBody: string | null;
  noticeVersion: number;
};

export function ConsentForm({
  token,
  purposes,
}: {
  token: string;
  purposes: Purpose[];
}) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [state, setState] = useState<Record<string, boolean>>({});

  async function set(purposeId: string, granted: boolean) {
    if (!email) {
      toast.error("Enter your email first");
      return;
    }
    setBusy(`${purposeId}:${granted}`);
    try {
      const res = await fetch(`/api/consent/${token}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ subjectRef: email, purposeId, granted }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
      setState((s) => ({ ...s, [purposeId]: granted }));
      toast.success(granted ? "Consent recorded" : "Consent withdrawn");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card className="mt-6">
      <label className="text-sm font-medium">
        Your email
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="mt-1"
          required
        />
      </label>

      <div className="mt-5 space-y-3">
        {purposes.map((p) => (
          <div
            key={p.id}
            className="border-border/60 flex items-center gap-3 border-t pt-3 first:border-0 first:pt-0"
          >
            <div className="min-w-0 flex-1">
              <span className="text-sm font-medium">{p.name}</span>
              {p.required && <StatusChip tone="risk">Required</StatusChip>}
              {p.description && (
                <p className="text-muted-foreground text-xs">{p.description}</p>
              )}
              {p.noticeBody && (
                <p className="text-muted-foreground mt-1 text-xs whitespace-pre-wrap">
                  {p.noticeBody}
                </p>
              )}
              <p className="text-text-tertiary text-[10px]">
                Notice v{p.noticeVersion}
              </p>
              {p.id in state && (
                <p className="text-text-tertiary mt-0.5 text-[11px]">
                  {state[p.id] ? "Granted" : "Withdrawn"}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => set(p.id, true)}
              disabled={busy !== null}
              className="bg-primary text-primary-foreground inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold"
            >
              <Check className="h-3.5 w-3.5" /> Grant
            </button>
            <button
              type="button"
              onClick={() => set(p.id, false)}
              disabled={busy !== null}
              className="border-border inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold"
            >
              <X className="h-3.5 w-3.5" /> Withdraw
            </button>
          </div>
        ))}
        {purposes.length === 0 && (
          <p className="text-muted-foreground text-sm">
            No consent purposes are currently published.
          </p>
        )}
      </div>
    </Card>
  );
}
