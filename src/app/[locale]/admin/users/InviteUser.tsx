"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import toast from "react-hot-toast";
import { useRouter } from "@/i18n/navigation";
import { Button, Card, inputClass } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";

type Org = { id: string; name: string };

export function InviteUser({
  orgs,
  canSetSuper,
}: {
  orgs: Org[];
  canSetSuper: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "MEMBER",
    orgId: "",
  });

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/orgs/members/invite", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          role: form.role,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Could not send invitation");
        return;
      }
      toast.success("Invitation sent");
      setSent(true);
      setForm({ name: "", email: "", role: "MEMBER", orgId: "" });
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <Button variant="outline" onClick={() => setOpen(true)} className="mb-4">
        <Mail className="h-4 w-4" /> Invite user
      </Button>
    );
  }

  return (
    <Card className="mb-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Invite user</h2>
        <button
          onClick={() => {
            setOpen(false);
            setSent(false);
          }}
          className="text-muted-foreground hover:text-foreground text-sm"
        >
          Close
        </button>
      </div>
      <p className="text-muted-foreground mt-1 text-sm">
        Sends an email invitation with a sign-in link. The recipient sets their
        own password.
      </p>

      {sent && (
        <div className="bg-success/12 text-success rounded-btn mt-4 px-3 py-2 text-sm">
          Invitation sent successfully. The user will receive an email with a
          sign-in link.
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
            disabled={sent}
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
            disabled={sent}
          />
        </label>
        <label className="text-sm">
          Role
          <select
            className={inputClass}
            value={form.role}
            onChange={(e) => set("role", e.target.value)}
            disabled={sent}
          >
            <option value="MEMBER">Member</option>
            <option value="STORE_MANAGER">Store Manager</option>
            <option value="ADMIN">Admin</option>
          </select>
        </label>

        <div className="sm:col-span-2">
          <Button type="submit" disabled={loading || sent}>
            {loading ? "Sending…" : sent ? "Sent" : "Send invitation"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
