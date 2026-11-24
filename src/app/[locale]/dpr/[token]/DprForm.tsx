"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Card, Button, Input } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";

const TYPES = [
  ["access", "Access my data"],
  ["correction", "Correct my data"],
  ["erasure", "Erase my data"],
  ["nomination", "Nominate someone"],
  ["consent_withdrawal", "Withdraw consent"],
  ["grievance", "Raise a grievance"],
] as const;

/**
 * `embed` = the widget renders inside a customer's page (third-party iframe).
 * FE-03 (docs/review/2026-11-22): the double-submit CSRF cookie is unavailable
 * there (Safari/iOS/Brave/Incognito block third-party cookies; SameSite=Lax
 * withholds it for cross-site requests), so the embed variant calls the
 * cookie-free, token-scoped /embed/api/dpr routes and does not send the
 * CSRF header or any credentials. The in-app variant keeps cookie-CSRF.
 * The embed variant also notifies with alert() — the embed page mounts no
 * <Toaster>, so toast calls would be silently discarded.
 */
export function DprForm({
  token,
  embed = false,
}: {
  token: string;
  embed?: boolean;
}) {
  const [type, setType] = useState<string>("access");
  const [principalName, setName] = useState("");
  const [principalEmail, setEmail] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  // S46-1: two-phase intake — details → email OTP → filed.
  const [verificationId, setVerificationId] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [done, setDone] = useState(false);

  const notify = embed
    ? {
        success: (m: string) => alert(m),
        error: (m: string) => alert(m),
      }
    : toast;

  const api = embed ? "/embed/api/dpr" : "/api/dpr";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`${api}/${token}`, {
        method: "POST",
        // Same-origin (in-app): include the session cookie + CSRF header.
        // Third-party (embed): no cookies — the token is the credential.
        credentials: embed ? "omit" : "include",
        headers: {
          "Content-Type": "application/json",
          ...(embed ? {} : csrfHeaders()),
        },
        body: JSON.stringify({ type, principalName, principalEmail, details }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setVerificationId(data.verificationId);
      notify.success("Verification code sent");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`${api}/${token}/verify`, {
        method: "POST",
        credentials: embed ? "omit" : "include",
        headers: {
          "Content-Type": "application/json",
          ...(embed ? {} : csrfHeaders()),
        },
        body: JSON.stringify({ verificationId, otp }),
      });
      const data = await res.json();
      if (!res.ok) {
        // Expired/locked → restart from the form with a fresh code.
        if (res.status === 410) {
          setVerificationId(null);
          setOtp("");
        }
        throw new Error(data.error ?? "Failed");
      }
      setDone(true);
      notify.success("Request submitted");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Card className="mt-6 text-center">
        <p className="font-semibold">Your request has been submitted.</p>
        <p className="text-muted-foreground mt-1 text-sm">
          Your identity was verified by email. The data fiduciary will respond
          within the statutory timeline.
        </p>
      </Card>
    );
  }

  if (verificationId) {
    return (
      <Card className="mt-6">
        <form onSubmit={verify} className="flex flex-col gap-4">
          <div>
            <p className="font-semibold">Verify your email</p>
            <p className="text-muted-foreground mt-1 text-sm">
              We sent a 6-digit code to{" "}
              <span className="font-medium">{principalEmail}</span>. Enter it
              below to file your request. The code expires in 15 minutes.
            </p>
          </div>
          <label className="text-sm font-medium">
            Verification code
            <Input
              value={otp}
              onChange={(e) =>
                setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              className="mt-1 tracking-[0.3em]"
            />
          </label>
          <Button type="submit" disabled={busy || otp.length !== 6}>
            {busy ? "Verifying…" : "Verify & submit request"}
          </Button>
          <button
            type="button"
            onClick={() => {
              setVerificationId(null);
              setOtp("");
            }}
            className="text-muted-foreground text-xs underline underline-offset-2"
          >
            Didn&apos;t get the code? Go back and resend
          </button>
        </form>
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
          {busy ? "Sending code…" : "Continue — verify email"}
        </Button>
        <p className="text-muted-foreground text-xs">
          To protect your data, we verify you control this email address before
          the request is filed.
        </p>
      </form>
    </Card>
  );
}
