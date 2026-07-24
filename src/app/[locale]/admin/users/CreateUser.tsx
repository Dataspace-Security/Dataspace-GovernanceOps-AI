"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import toast from "react-hot-toast";
import { useRouter } from "@/i18n/navigation";
import { Button, Card, inputClass } from "@/components/ui";

type Org = { id: string; name: string };

function randomPassword() {
  // Readable temp password: letters + digits + symbol.
  const base = Math.random().toString(36).slice(2, 8);
  const caps = base.slice(0, 2).toUpperCase();
  return `Dpdp-${caps}${base.slice(2)}${Math.floor(Math.random() * 90 + 10)}!`;
}

export function CreateUser({
  orgs,
  canSetSuper,
}: {
  orgs: Org[];
  canSetSuper: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [createdPw, setCreatedPw] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "ADMIN",
    orgId: "",
    password: randomPassword(),
    markVerified: true,
  });

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  function csrfHeader(): Record<string, string> {
    const m = document.cookie.match(/(?:^|; )csrf_token=([^;]+)/);
    return m ? { "x-csrf-token": decodeURIComponent(m[1]) } : {};
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/admin/users/create", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...csrfHeader() },
      body: JSON.stringify({
        name: form.name,
        email: form.email,
        role: form.role,
        orgId: form.orgId || undefined,
        password: form.password,
        markVerified: form.markVerified,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      toast.error(data.error ?? "Could not create user");
      return;
    }
    toast.success("User created");
    setCreatedPw(form.password);
    setForm({
      name: "",
      email: "",
      role: "ADMIN",
      orgId: "",
      password: randomPassword(),
      markVerified: true,
    });
    router.refresh();
  }

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)} className="mb-4">
        <UserPlus className="h-4 w-4" /> Create user
      </Button>
    );
  }

  return (
    <Card className="mb-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Create user</h2>
        <button
          onClick={() => setOpen(false)}
          className="text-muted-foreground hover:text-foreground text-sm"
        >
          Close
        </button>
      </div>
      <p className="text-muted-foreground mt-1 text-sm">
        Creates the account with a temporary password.
      </p>

      {createdPw && (
        <div className="bg-success/12 text-success rounded-btn mt-4 px-3 py-2 text-sm">
          User created. Temporary password:{" "}
          <code className="font-mono font-bold">{createdPw}</code> — share it
          securely; they can change it on the account page.
        </div>
      )}

      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          Name
          <input
            required
            className={inputClass}
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </label>
        <label className="text-sm">
          Email
          <input
            type="email"
            required
            className={inputClass}
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
          />
        </label>
        <label className="text-sm">
          Role
          <select
            className={inputClass}
            value={form.role}
            onChange={(e) => set("role", e.target.value)}
          >
            <option value="MEMBER">Member</option>
            <option value="ADMIN">Admin</option>
            {canSetSuper && <option value="CONSULTANT">Consultant</option>}
            {canSetSuper && <option value="SUPER_ADMIN">Super Admin</option>}
          </select>
        </label>
        {canSetSuper && (
          <label className="text-sm">
            Organisation (optional)
            <select
              className={inputClass}
              value={form.orgId}
              onChange={(e) => set("orgId", e.target.value)}
            >
              <option value="">— none —</option>
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="text-sm sm:col-span-2">
          Temporary password
          <div className="flex gap-2">
            <input
              required
              minLength={8}
              className={inputClass}
              value={form.password}
              onChange={(e) => set("password", e.target.value)}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => set("password", randomPassword())}
            >
              Regenerate
            </Button>
          </div>
        </label>

        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            checked={form.markVerified}
            onChange={(e) => set("markVerified", e.target.checked)}
          />
          Mark email as verified (skip verification email)
        </label>

        <div className="sm:col-span-2">
          <Button type="submit" disabled={loading}>
            {loading ? "Creating…" : "Create user"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
