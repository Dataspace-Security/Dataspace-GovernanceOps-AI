"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Badge, Button, Card, Input } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { csrfHeaders } from "@/lib/csrf";

type Update = {
  id: string;
  title: string;
  source: string;
  status: string;
  frameworkKey: string;
  publishedAt: string;
  impactedCodes: string[];
};
type Framework = { key: string; name: string };
type Control = { code: string; title: string };

const SOURCES = ["dpdp", "rbi", "sebi", "certin", "iso", "pci"];
const STATUSES = ["draft", "new", "reviewed", "actioned"];
const STATUS_VARIANT = {
  draft: "neutral",
  new: "warning",
  reviewed: "neutral",
  actioned: "success",
} as const;

export function RegWatchAdmin({
  updates,
  frameworks,
  controls,
}: {
  updates: Update[];
  frameworks: Framework[];
  controls: Control[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [ingest, setIngest] = useState(false);

  return (
    <div className="mt-6">
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => {
            setOpen((v) => !v);
            setIngest(false);
          }}
        >
          {open ? "Cancel" : "New update"}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setIngest((v) => !v);
            setOpen(false);
          }}
        >
          {ingest ? "Cancel" : "Draft from source (AI)"}
        </Button>
      </div>

      {open && (
        <CreateForm
          frameworks={frameworks}
          controls={controls}
          onDone={() => {
            setOpen(false);
            router.refresh();
          }}
        />
      )}

      {ingest && (
        <IngestForm
          frameworks={frameworks}
          onDone={() => {
            setIngest(false);
            router.refresh();
          }}
        />
      )}

      <div className="mt-6 space-y-3">
        {updates.map((u) => (
          <UpdateRow key={u.id} update={u} />
        ))}
      </div>
    </div>
  );
}

function IngestForm({
  frameworks,
  onDone,
}: {
  frameworks: Framework[];
  onDone: () => void;
}) {
  const [frameworkKey, setFrameworkKey] = useState(
    frameworks[0]?.key ?? "dpdp",
  );
  const [source, setSource] = useState("dpdp");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    summary: string;
    impactedControlCodes: string[];
    aiGenerated: boolean;
  } | null>(null);

  async function submit() {
    if (!title.trim() || text.trim().length < 10) {
      toast.error("Title and a longer update text are required.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/regwatch/ingest", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ frameworkKey, source, title, text }),
      });
      if (res.ok) {
        const d = await res.json();
        setResult(d);
        toast.success(
          d.aiGenerated ? "AI draft created" : "Draft created (rule-based)",
        );
      } else toast.error("Could not create draft");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="mt-4">
      <p className="text-muted-foreground mb-3 text-sm">
        Paste a regulator update — the AI drafts a summary and suggests impacted
        controls. It lands as a <strong>draft</strong> for review before
        publishing. (Falls back to keyword matching when AI is off.)
      </p>
      {result ? (
        <div className="space-y-2">
          <p className="text-sm font-semibold">
            Draft created {result.aiGenerated ? "(AI)" : "(rule-based)"}
          </p>
          <p className="text-muted-foreground text-sm">{result.summary}</p>
          <div className="flex flex-wrap gap-1.5">
            {result.impactedControlCodes.length === 0 ? (
              <span className="text-muted-foreground text-xs">
                No controls auto-tagged — tag manually after publishing.
              </span>
            ) : (
              result.impactedControlCodes.map((c) => (
                <Badge key={c} variant="neutral">
                  {c}
                </Badge>
              ))
            )}
          </div>
          <Button size="sm" className="mt-2" onClick={onDone}>
            Close & review drafts
          </Button>
        </div>
      ) : (
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Labeled label="Framework">
              <Select
                value={frameworkKey}
                onChange={setFrameworkKey}
                options={frameworks.map((f) => f.key)}
              />
            </Labeled>
            <Labeled label="Source">
              <Select value={source} onChange={setSource} options={SOURCES} />
            </Labeled>
            <Labeled label="Title">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. RBI circular on…"
              />
            </Labeled>
          </div>
          <Labeled label="Update text / excerpt">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={5}
              className="border-border bg-card focus-visible:border-primary focus-visible:ring-ring/30 rounded-btn w-full border px-3 py-2 text-sm outline-none focus-visible:ring-2"
              placeholder="Paste the regulator update text here…"
            />
          </Labeled>
          <div>
            <Button onClick={submit} disabled={busy}>
              {busy ? "Drafting…" : "Draft with AI"}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function CreateForm({
  frameworks,
  controls,
  onDone,
}: {
  frameworks: Framework[];
  controls: Control[];
  onDone: () => void;
}) {
  const [frameworkKey, setFrameworkKey] = useState(
    frameworks[0]?.key ?? "dpdp",
  );
  const [source, setSource] = useState("dpdp");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [publishedAt, setPublishedAt] = useState("");
  const [codes, setCodes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const toggle = (code: string) =>
    setCodes((c) =>
      c.includes(code) ? c.filter((x) => x !== code) : [...c, code],
    );

  async function submit() {
    if (!title.trim() || !summary.trim() || !publishedAt) {
      toast.error("Title, summary and date are required.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/regwatch", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          frameworkKey,
          source,
          title,
          summary,
          publishedAt,
          impactedControlCodes: codes,
        }),
      });
      if (res.ok) {
        toast.success("Update published");
        onDone();
      } else toast.error("Could not publish update");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="mt-4">
      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Labeled label="Framework">
            <Select
              value={frameworkKey}
              onChange={setFrameworkKey}
              options={frameworks.map((f) => f.key)}
            />
          </Labeled>
          <Labeled label="Source">
            <Select value={source} onChange={setSource} options={SOURCES} />
          </Labeled>
          <Labeled label="Published">
            <Input
              type="date"
              value={publishedAt}
              onChange={(e) => setPublishedAt(e.target.value)}
            />
          </Labeled>
        </div>
        <Labeled label="Title">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. DPDP Rules 2025 notified"
          />
        </Labeled>
        <Labeled label="Summary">
          <textarea
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            rows={3}
            className="border-border bg-card focus-visible:border-primary focus-visible:ring-ring/30 rounded-btn w-full border px-3 py-2 text-sm outline-none focus-visible:ring-2"
            placeholder="What changed and who it affects."
          />
        </Labeled>
        <div>
          <p className="mb-2 text-sm font-medium">
            Impacted controls ({codes.length})
          </p>
          <div className="rounded-btn border-border max-h-48 overflow-y-auto border p-2">
            <div className="flex flex-wrap gap-2">
              {controls.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  title={c.title}
                  onClick={() => toggle(c.code)}
                  className={
                    codes.includes(c.code)
                      ? "border-primary bg-primary text-primary-foreground rounded-full border px-2.5 py-1 text-xs font-medium"
                      : "border-border hover:bg-surface-muted rounded-full border px-2.5 py-1 text-xs"
                  }
                >
                  {c.code}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div>
          <Button onClick={submit} disabled={busy}>
            {busy ? "Publishing…" : "Publish update"}
          </Button>
        </div>
      </div>
    </Card>
  );
}

function UpdateRow({ update }: { update: Update }) {
  const router = useRouter();
  const [status, setStatus] = useState(update.status);
  const [busy, setBusy] = useState(false);

  async function changeStatus(next: string) {
    setStatus(next);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/regwatch", {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ id: update.id, status: next }),
      });
      if (res.ok) {
        toast.success("Status updated");
        router.refresh();
      } else {
        setStatus(update.status);
        toast.error("Could not update status");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="neutral">{update.frameworkKey}</Badge>
        <Badge variant="neutral">{update.source}</Badge>
        <Badge
          variant={
            STATUS_VARIANT[status as keyof typeof STATUS_VARIANT] ?? "neutral"
          }
        >
          {status}
        </Badge>
        <span className="text-muted-foreground ml-auto text-xs">
          {update.publishedAt}
        </span>
      </div>
      <p className="mt-2 font-semibold">{update.title}</p>
      <p className="text-muted-foreground mt-1 text-xs">
        {update.impactedCodes.length} impacted controls ·{" "}
        {update.impactedCodes.join(", ") || "none"}
      </p>
      <div className="mt-3 flex items-center gap-2">
        <span className="text-muted-foreground text-xs">Status</span>
        <Select
          value={status}
          onChange={changeStatus}
          options={STATUSES}
          disabled={busy}
        />
      </div>
    </Card>
  );
}

function Labeled({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

function Select({
  value,
  onChange,
  options,
  disabled = false,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  disabled?: boolean;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className="border-border bg-card rounded-btn h-10 w-full border px-2 text-sm"
    >
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}
