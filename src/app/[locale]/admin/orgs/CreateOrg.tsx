"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { useRouter } from "@/i18n/navigation";
import { Button, Card } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";

export function CreateOrg() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/admin/orgs", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ name, billingEmail: email || undefined }),
      });
      if (!res.ok) {
        toast.error("Could not create organisation");
        return;
      }
      toast.success("Organisation created");
      setName("");
      setEmail("");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  const cls =
    "focus-visible:ring-ring w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2";

  return (
    <Card>
      <h2 className="text-lg font-semibold">New organisation</h2>
      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-3">
        <input
          placeholder="Name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={cls}
        />
        <input
          placeholder="Billing email (optional)"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={cls}
        />
        <Button type="submit" disabled={loading}>
          {loading ? "Creating…" : "Create"}
        </Button>
      </form>
    </Card>
  );
}
