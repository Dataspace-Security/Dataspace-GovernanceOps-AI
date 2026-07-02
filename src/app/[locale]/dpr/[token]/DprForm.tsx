"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Card, Button, Input } from "@/components/ui";

const TYPES = [
  ["access", "Access my data"],
  ["correction", "Correct my data"],
  ["erasure", "Erase my data"],
  ["nomination", "Nominate someone"],
  ["consent_withdrawal", "Withdraw consent"],
  ["grievance", "Raise a grievance"],
] as const;

export function DprForm({ token }: { token: string }) {
  const [type, setType] = useState<string>("access");
  const [principalName, setName] = useState("");
  const [principalEmail, setEmail] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/dpr/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, principalName, principalEmail, details }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setDone(true);
      toast.success("Request submitted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Card className="mt-6 text-center">
        <p className="font-semibold">Your request has been submitted.</p>
        <p className="text-muted-foreground mt-1 text-sm">
          The data fiduciary will respond within the statutory timeline.
        </p>
      </Card>
    );
  }

  return (
    <Card className="mt-6">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="text-sm font-medium">
          Request type
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="border-border bg-card mt-1 h-10 w-full rounded-md border px-3 text-sm"
          >
            {TYPES.map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Full name
          <Input
            value={principalName}
            onChange={(e) => setName(e.target.value)}
            required
            className="mt-1"
          />
        </label>
        <label className="text-sm font-medium">
          Email
          <Input
            type="email"
            value={principalEmail}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="mt-1"
          />
        </label>
        <label className="text-sm font-medium">
          Details
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={4}
            className="border-border bg-card mt-1 w-full rounded-md border p-2 text-sm"
            placeholder="Describe your request…"
          />
        </label>
        <Button
          type="submit"
          disabled={busy || !principalName || !principalEmail}
        >
          {busy ? "Submitting…" : "Submit request"}
        </Button>
      </form>
    </Card>
  );
}
