"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { UserPlus, GraduationCap, ShieldCheck, UserMinus } from "lucide-react";
import { Card, Button, Input, StatusChip } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";

type Person = {
  id: string;
  name: string;
  email: string;
  role: string | null;
  department: string | null;
  status: string;
  startedAt: string;
  offboardedAt: string | null;
  accessCount: number;
  acked: boolean;
  staleAccess: boolean;
};
type Training = {
  id: string;
  title: string;
  version: number;
  publishedAt: string;
} | null;
type Stats = {
  total: number;
  active: number;
  coverage: number;
  staleAccess: number;
};

export function PersonnelConsole({
  people,
  training,
  stats,
}: {
  people: Person[];
  training: Training;
  stats: Stats;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [trainOpen, setTrainOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "",
    department: "",
  });
  const [train, setTrain] = useState({ title: "", body: "" });

  async function send(url: string, method: string, body?: object, ok = "Done") {
    setBusy(true);
    try {
      const headers: Record<string, string> = { ...csrfHeaders() };
      if (body) headers["Content-Type"] = "application/json";
      const res = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success(ok);
      router.refresh();
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addPerson() {
    if (!form.name.trim() || !form.email.trim()) return;
    if (
      await send(
        "/api/personnel",
        "POST",
        {
          name: form.name,
          email: form.email,
          role: form.role || undefined,
          department: form.department || undefined,
        },
        "Person added",
      )
    ) {
      setForm({ name: "", email: "", role: "", department: "" });
      setAddOpen(false);
    }
  }

  async function publishTraining() {
    if (!train.title.trim() || !train.body.trim()) return;
    if (
      await send("/api/personnel/training", "POST", train, "Training published")
    ) {
      setTrain({ title: "", body: "" });
      setTrainOpen(false);
    }
  }

  return (
    <div className="mt-8">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Personnel" value={stats.total} />
        <Stat label="Active" value={stats.active} />
        <Stat
          label="Training coverage"
          value={`${stats.coverage}%`}
          warn={training !== null && stats.coverage < 100}
        />
        <Stat
          label="Stale access"
          value={stats.staleAccess}
          warn={stats.staleAccess > 0}
        />
      </div>

      {/* Training */}
      <Card className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GraduationCap className="text-muted-foreground h-4 w-4" />
            <span className="font-semibold">Privacy training</span>
            {training ? (
              <span className="text-text-tertiary text-xs">
                v{training.version} · {training.title} · {training.publishedAt}
              </span>
            ) : (
              <span className="text-text-tertiary text-xs">
                Not published yet
              </span>
            )}
          </div>
          <Button
            variant="secondary"
            onClick={() => setTrainOpen((o) => !o)}
            disabled={busy}
          >
            {training ? "Publish new version" : "Publish training"}
          </Button>
        </div>
        {trainOpen && (
          <div className="mt-3 flex flex-col gap-2">
            <Input
              value={train.title}
              onChange={(e) => setTrain({ ...train, title: e.target.value })}
              placeholder="DPDP privacy & data-handling training"
            />
            <textarea
              value={train.body}
              onChange={(e) => setTrain({ ...train, body: e.target.value })}
              rows={4}
              placeholder="Training content / acknowledgement statement…"
              className="border-border bg-card rounded-md border p-2 text-sm"
            />
            <div>
              <Button
                onClick={publishTraining}
                disabled={busy || !train.title.trim() || !train.body.trim()}
              >
                Publish
              </Button>
            </div>
          </div>
        )}
      </Card>

      <div className="mt-6 flex items-center justify-between">
        <h2 className="text-lg font-bold">Roster</h2>
        <Button onClick={() => setAddOpen((o) => !o)} disabled={busy}>
          <UserPlus className="h-4 w-4" /> Add person
        </Button>
      </div>

      {addOpen && (
        <Card className="mt-3 grid gap-3 sm:grid-cols-2">
          <Input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Full name"
          />
          <Input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="email@company.com"
          />
          <Input
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            placeholder="Role (optional)"
          />
          <Input
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
            placeholder="Department (optional)"
          />
          <div className="sm:col-span-2">
            <Button
              onClick={addPerson}
              disabled={busy || !form.name.trim() || !form.email.trim()}
            >
              Save person
            </Button>
          </div>
        </Card>
      )}

      <div className="mt-4 flex flex-col gap-2">
        {people.length === 0 && (
          <Card className="text-muted-foreground text-sm">
            No personnel yet. Add the people who can access personal data.
          </Card>
        )}
        {people.map((p) => (
          <Card key={p.id} className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate font-semibold">{p.name}</span>
                <span className="text-text-tertiary truncate text-xs">
                  {p.email}
                </span>
              </div>
              <div className="text-text-tertiary mt-0.5 text-[11px]">
                {[p.role, p.department].filter(Boolean).join(" · ") || "—"} ·{" "}
                {p.accessCount} access
                {p.status === "offboarded" && p.offboardedAt
                  ? ` · offboarded ${p.offboardedAt}`
                  : ""}
              </div>
            </div>

            {p.staleAccess && <StatusChip tone="bad">Stale access</StatusChip>}
            {p.status === "active" &&
              (p.acked ? (
                <StatusChip tone="ok">Trained</StatusChip>
              ) : training ? (
                <StatusChip tone="risk">Untrained</StatusChip>
              ) : null)}
            {p.status === "offboarded" && (
              <StatusChip tone="idle">Offboarded</StatusChip>
            )}

            <div className="flex shrink-0 items-center gap-2">
              {p.status === "active" && training && !p.acked && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    send(
                      "/api/personnel/training/ack",
                      "POST",
                      { personnelId: p.id },
                      "Acknowledged",
                    )
                  }
                  disabled={busy}
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> Mark trained
                </Button>
              )}
              {p.status === "active" ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    send(
                      `/api/personnel?id=${p.id}`,
                      "PATCH",
                      { action: "offboard" },
                      "Offboarded · access revoked",
                    )
                  }
                  disabled={busy}
                >
                  <UserMinus className="h-3.5 w-3.5" /> Offboard
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    send(
                      `/api/personnel?id=${p.id}`,
                      "PATCH",
                      { action: "reactivate" },
                      "Reactivated",
                    )
                  }
                  disabled={busy}
                >
                  Reactivate
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  warn,
}: {
  label: string;
  value: string | number;
  warn?: boolean;
}) {
  return (
    <Card className="py-3">
      <p className="text-text-tertiary text-[11px] font-semibold tracking-wide uppercase">
        {label}
      </p>
      <p
        className={`mt-1 text-2xl font-extrabold ${warn ? "text-danger" : ""}`}
      >
        {value}
      </p>
    </Card>
  );
}
