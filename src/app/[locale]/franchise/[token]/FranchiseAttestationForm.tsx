"use client";

import { useEffect, useState } from "react";
import { Card, Button, Input } from "@/components/ui";
import { ShieldCheck, CheckCircle2 } from "lucide-react";
import { csrfHeaders } from "@/lib/csrf";

type Item = { key: string; label: string };
type Loaded = {
  campaignName: string;
  franchiseName: string;
  items: Item[];
  alreadySubmitted: boolean;
};

export function FranchiseAttestationForm({ token }: { token: string }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [documentUrl, setDocumentUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch(`/api/franchise/${token}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((d: Loaded) => {
        setData(d);
        setDone(d.alreadySubmitted);
      })
      .catch(() => setError("This link is invalid or has expired."));
  }, [token]);

  async function submit() {
    setBusy(true);
    try {
      const res = await fetch(`/api/franchise/${token}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          answers: checks,
          documentUrl: documentUrl || null,
        }),
      });
      if (!res.ok) throw new Error();
      setDone(true);
    } catch {
      setError("Could not submit. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return (
      <Card className="text-center">
        <p className="text-muted-foreground text-sm">{error}</p>
      </Card>
    );
  }
  if (!data) {
    return (
      <Card className="text-center">
        <p className="text-muted-foreground text-sm">Loading…</p>
      </Card>
    );
  }
  if (done) {
    return (
      <Card className="flex flex-col items-center text-center">
        <span className="bg-success/12 text-success grid h-11 w-11 place-items-center rounded-xl">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-xl font-bold">Attestation submitted</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Thank you, {data.franchiseName}. Your DPDP processor attestation has
          been recorded.
        </p>
      </Card>
    );
  }

  const allChecked = data.items.every((i) => checks[i.key]);

  return (
    <Card>
      <span className="bg-accent text-primary grid h-10 w-10 place-items-center rounded-xl">
        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
      </span>
      <h1 className="mt-4 text-xl font-bold">DPDP processor attestation</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        {data.franchiseName} · {data.campaignName}
      </p>

      <div className="mt-6 space-y-3">
        {data.items.map((i) => (
          <label key={i.key} className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={!!checks[i.key]}
              onChange={(e) =>
                setChecks((c) => ({ ...c, [i.key]: e.target.checked }))
              }
            />
            <span>{i.label}</span>
          </label>
        ))}
      </div>

      <label className="mt-5 block text-sm font-medium">
        Signed DPA / evidence link (optional)
        <Input
          value={documentUrl}
          onChange={(e) => setDocumentUrl(e.target.value)}
          placeholder="https://…"
          className="mt-1"
        />
      </label>

      <Button
        onClick={submit}
        disabled={busy || !allChecked}
        className="mt-6 w-full"
      >
        {busy ? "Submitting…" : "Submit attestation"}
      </Button>
      {!allChecked && (
        <p className="text-text-tertiary mt-2 text-center text-xs">
          Please confirm all items to submit.
        </p>
      )}
    </Card>
  );
}
