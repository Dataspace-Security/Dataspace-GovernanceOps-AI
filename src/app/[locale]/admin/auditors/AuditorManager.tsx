"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Card, Button, Input, Badge } from "@/components/ui";
import { AUDITABLE_FRAMEWORKS, frameworkLabel } from "@/lib/auditor/frameworks";
import { UserPlus, Copy, Check, Trash2 } from "lucide-react";
import { csrfHeaders } from "@/lib/csrf";

type Auditor = {
  id: string;
  email: string;
  name: string | null;
  frameworks: string[];
};

type Credential = {
  email: string;
  tempPassword: string | null;
  loginUrl: string;
  frameworks: string[];
};

export function AuditorManager({ auditors }: { auditors: Auditor[] }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [frameworks, setFrameworks] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cred, setCred] = useState<Credential | null>(null);
  const [copied, setCopied] = useState(false);

  const toggle = (key: string) =>
    setFrameworks((f) =>
      f.includes(key) ? f.filter((k) => k !== key) : [...f, key],
    );

  async function invite() {
    if (!email.trim() || frameworks.length === 0) {
      setError("Enter an email and pick at least one framework.");
      return;
    }
    setBusy(true);
    setError(null);
    setCred(null);
    try {
      const res = await fetch("/api/admin/auditors", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ email, name: name || undefined, frameworks }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? "Could not invite the auditor.");
        return;
      }
      setCred({
        email: body.auditor.email,
        tempPassword: body.auditor.tempPassword,
        loginUrl: body.loginUrl,
        frameworks: body.auditor.frameworks,
      });
      setEmail("");
      setName("");
      setFrameworks([]);
      router.refresh();
    } catch (err) {
      console.error(err);
      setError("Could not invite the auditor.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/auditors/${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: csrfHeaders(),
      });
      if (res.ok) router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setBusy(false);
    }
  }

  const copyInvite = async () => {
    if (!cred) return;
    const text = cred.tempPassword
      ? `Audit portal: ${cred.loginUrl}\nEmail: ${cred.email}\nTemporary password: ${cred.tempPassword}\nFrameworks: ${cred.frameworks.map(frameworkLabel).join(", ")}`
      : `Audit portal: ${cred.loginUrl}\nEmail: ${cred.email}\nFrameworks: ${cred.frameworks.map(frameworkLabel).join(", ")}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Invite form */}
      <Card>
        <h2 className="flex items-center gap-2 font-semibold">
          <UserPlus className="text-primary h-4 w-4" /> Invite an auditor
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Email
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="auditor@firm.com"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Name (optional)
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Auditor"
              className="mt-1"
            />
          </label>
        </div>
        <fieldset className="mt-3">
          <legend className="text-sm font-medium">Frameworks</legend>
          <div className="mt-2 flex flex-wrap gap-3">
            {AUDITABLE_FRAMEWORKS.map((f) => (
              <label
                key={f.key}
                className="border-border rounded-btn flex cursor-pointer items-center gap-2 border px-3 py-1.5 text-sm"
              >
                <input
                  type="checkbox"
                  checked={frameworks.includes(f.key)}
                  onChange={() => toggle(f.key)}
                />
                {f.label}
              </label>
            ))}
          </div>
        </fieldset>
        {error && <p className="text-danger mt-3 text-sm">{error}</p>}
        <div className="mt-4">
          <Button onClick={invite} disabled={busy}>
            {busy ? "Inviting…" : "Invite auditor"}
          </Button>
        </div>

        {cred && (
          <div className="rounded-card border-primary/30 bg-accent/20 mt-4 border p-4">
            <p className="text-sm font-semibold">
              {cred.tempPassword
                ? "Auditor invited — share these sign-in details securely"
                : "Auditor access updated"}
            </p>
            <dl className="mt-2 space-y-1 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Login URL</dt>
                <dd className="font-mono text-xs break-all">{cred.loginUrl}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="font-medium">{cred.email}</dd>
              </div>
              {cred.tempPassword && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Temp password</dt>
                  <dd className="font-mono">{cred.tempPassword}</dd>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Frameworks</dt>
                <dd className="font-medium">
                  {cred.frameworks.map(frameworkLabel).join(", ")}
                </dd>
              </div>
            </dl>
            <Button
              size="sm"
              variant="secondary"
              className="mt-3"
              onClick={copyInvite}
            >
              {copied ? (
                <>
                  <Check className="mr-1 h-4 w-4" /> Copied
                </>
              ) : (
                <>
                  <Copy className="mr-1 h-4 w-4" /> Copy sign-in invite
                </>
              )}
            </Button>
            <p className="text-muted-foreground mt-2 text-xs">
              No email is sent — pass these details to the auditor out-of-band.
            </p>
          </div>
        )}
      </Card>

      {/* Existing auditors */}
      <Card padded={false}>
        <div className="border-border border-b px-4 py-3">
          <h2 className="font-semibold">
            Active auditors{" "}
            <span className="text-muted-foreground text-sm font-normal">
              ({auditors.length})
            </span>
          </h2>
        </div>
        {auditors.length === 0 ? (
          <p className="text-muted-foreground px-4 py-6 text-sm">
            No external auditors yet.
          </p>
        ) : (
          <ul className="divide-border divide-y">
            {auditors.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-medium">{a.name ?? a.email}</p>
                  {a.name && (
                    <p className="text-muted-foreground text-xs">{a.email}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {a.frameworks.map((f) => (
                    <Badge key={f} variant="neutral">
                      {frameworkLabel(f)}
                    </Badge>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => revoke(a.id)}
                  disabled={busy}
                  className="text-danger ml-auto inline-flex items-center gap-1 text-sm"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Revoke
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
