"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import {
  FileText,
  MessageSquare,
  Sparkles,
  Send,
  Lock,
  Trash2,
  FileDown,
} from "lucide-react";
import { Button, Card } from "@/components/ui";
import { cn } from "@/lib/utils";
import { csrfHeaders } from "@/lib/csrf";

type FrameworkKey = "dpdp" | "sebi_cscrf";
type PolicyType = { key: string; title: string };
type PolicyRef = { id: string; type: string; title: string; createdAt: string };
type Msg = { role: "user" | "assistant"; content: string };

export type FrameworkConfig = {
  key: FrameworkKey;
  label: string;
  policyTypes: PolicyType[];
  copilotEntitled: boolean;
  copilotUpgradeTo: string;
  copilotBlurb: string;
  suggestions: string[];
};

export function AiWorkspace({
  aiLive,
  framework: active,
  initialPolicies,
}: {
  aiLive: boolean;
  /** The single framework this advisor serves (DPDP at /ai, SEBI at /sebi/ai). */
  framework: FrameworkConfig;
  initialPolicies: PolicyRef[];
}) {
  const [tab, setTab] = useState<"policies" | "copilot">("policies");
  const copilotLabel =
    active.key === "sebi_cscrf" ? "Cyber copilot" : "DPO copilot";

  return (
    <div className="mt-8">
      <div className="border-border flex gap-1 border-b">
        <Tab
          on={tab === "policies"}
          go={() => setTab("policies")}
          icon={<FileText className="h-4 w-4" />}
        >
          Policy generator
        </Tab>
        <Tab
          on={tab === "copilot"}
          go={() => setTab("copilot")}
          icon={<MessageSquare className="h-4 w-4" />}
        >
          {copilotLabel}
        </Tab>
      </div>
      <div className="mt-6">
        {tab === "policies" ? (
          <Policies
            aiLive={aiLive}
            framework={active.key}
            policyTypes={active.policyTypes}
            initial={initialPolicies}
          />
        ) : (
          <Copilot
            framework={active.key}
            entitled={active.copilotEntitled}
            upgradeTo={active.copilotUpgradeTo}
            blurb={active.copilotBlurb}
            suggestions={active.suggestions}
          />
        )}
      </div>
    </div>
  );
}

function Policies({
  aiLive,
  framework,
  policyTypes,
  initial,
}: {
  aiLive: boolean;
  framework: FrameworkKey;
  policyTypes: PolicyType[];
  initial: PolicyRef[];
}) {
  const [policies, setPolicies] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    title: string;
    content: string;
  } | null>(null);

  async function generate(type: string, title: string) {
    setBusy(type);
    try {
      const res = await fetch("/api/ai/policy", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ type, framework }),
      });
      if (!res.ok) throw new Error();
      const d = await res.json();
      setPolicies((p) => [
        {
          id: d.policyId,
          type,
          title,
          createdAt: new Date().toISOString().slice(0, 10),
        },
        ...p,
      ]);
      setPreview({ title, content: d.content });
      toast.success(`${title} generated (${d.mode})`);
    } catch {
      toast.error("Could not generate document.");
    } finally {
      setBusy(null);
    }
  }
  async function del(id: string) {
    setPolicies((p) => p.filter((x) => x.id !== id));
    await fetch(`/api/ai/policy/${id}`, {
      method: "DELETE",
      credentials: "include",
      headers: csrfHeaders(),
    });
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div>
        <Card>
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            Generate a document {aiLive ? "(AI-grounded)" : "(rule template)"}
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {policyTypes.map((p) => (
              <Button
                key={p.key}
                variant="secondary"
                size="sm"
                disabled={busy !== null}
                onClick={() => generate(p.key, p.title)}
              >
                <Sparkles className="h-4 w-4" />
                {busy === p.key ? "Drafting…" : p.title}
              </Button>
            ))}
          </div>
        </Card>

        <Card className="mt-5" padded={false}>
          <div className="border-border border-b px-4 py-2 text-sm font-semibold">
            Generated documents
          </div>
          {policies.length === 0 ? (
            <p className="text-muted-foreground px-4 py-4 text-sm">None yet.</p>
          ) : (
            <ul className="divide-border divide-y">
              {policies.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-2 px-4 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{p.title}</p>
                    <p className="text-muted-foreground text-xs">
                      {p.createdAt}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <a
                      href={`/api/ai/policy/${p.id}/export?format=pdf`}
                      className="text-primary text-xs font-semibold"
                      title="PDF"
                    >
                      PDF
                    </a>
                    <a
                      href={`/api/ai/policy/${p.id}/export?format=docx`}
                      className="text-primary text-xs font-semibold"
                      title="DOCX"
                    >
                      <FileDown className="inline h-4 w-4" />
                    </a>
                    <button
                      onClick={() => del(p.id)}
                      className="text-muted-foreground hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="max-h-[36rem] overflow-y-auto">
        {preview ? (
          <>
            <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
              Preview — {preview.title}
            </p>
            <pre className="mt-3 text-sm whitespace-pre-wrap">
              {preview.content}
            </pre>
          </>
        ) : (
          <p className="text-muted-foreground text-sm">
            Generate a document to preview it here, then export to PDF or DOCX.
          </p>
        )}
      </Card>
    </div>
  );
}

function Copilot({
  framework,
  entitled,
  upgradeTo,
  blurb,
  suggestions,
}: {
  framework: FrameworkKey;
  entitled: boolean;
  upgradeTo: string;
  blurb: string;
  suggestions: string[];
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  if (!entitled) {
    return (
      <Card className="mx-auto max-w-lg text-center">
        <span className="bg-accent text-primary mx-auto grid h-12 w-12 place-items-center rounded-2xl">
          <Lock className="h-6 w-6" />
        </span>
        <h3 className="mt-3 text-lg font-bold">
          {framework === "sebi_cscrf" ? "Cyber copilot" : "DPO Copilot"}
        </h3>
        <p className="text-muted-foreground mt-2 text-sm">{blurb}</p>
        <p className="text-primary mt-3 text-sm font-semibold capitalize">
          Available on the {upgradeTo} plan
        </p>
        <Button href="/billing" className="mt-5">
          Upgrade plan
        </Button>
      </Card>
    );
  }

  async function send() {
    const text = input.trim();
    if (!text || sending) return;
    const next: Msg[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    setSending(true);
    try {
      const res = await fetch("/api/ai/copilot", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ message: text, framework }),
      });
      const d = await res.json();
      setMessages((m) => [
        ...m,
        { role: "assistant", content: d.answer ?? d.error ?? "…" },
      ]);
    } catch {
      toast.error("Copilot failed.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Card
      padded={false}
      className="flex min-h-[28rem] flex-col overflow-hidden"
    >
      {/* Branded header */}
      <div className="border-border flex items-center gap-2.5 border-b px-5 py-3">
        <span
          className="grid h-8 w-8 place-items-center rounded-lg text-white"
          style={{ background: "linear-gradient(135deg,#0071e3,#6a4ad6)" }}
        >
          <Sparkles className="h-4 w-4" />
        </span>
        <div>
          <p className="text-[13px] font-semibold">Dataspace AI</p>
          <p className="text-text-tertiary text-[11px]">
            {framework === "sebi_cscrf"
              ? "Grounded only in your SEBI CSCRF posture"
              : "Grounded only in your DPDP controls & evidence"}
          </p>
        </div>
        <span className="text-text-tertiary ml-auto hidden text-[11px] sm:block">
          Provisional · cite-checked
        </span>
      </div>

      {/* Thread */}
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {messages.length === 0 ? (
          <div className="text-center">
            <p className="text-muted-foreground mx-auto max-w-sm text-sm">
              Ask anything about your compliance posture. Answers are grounded
              in your org&apos;s controls and evidence.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setInput(s)}
                  className="border-border hover:bg-surface-muted rounded-full border px-3 py-1.5 text-xs font-medium transition"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) => (
            <div
              key={i}
              className={cn(
                "flex items-start gap-2.5",
                m.role === "user" ? "flex-row-reverse" : "",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] font-bold text-white",
                  m.role === "user" ? "bg-primary" : "",
                )}
                style={
                  m.role === "assistant"
                    ? { background: "linear-gradient(135deg,#0071e3,#6a4ad6)" }
                    : undefined
                }
              >
                {m.role === "user" ? "You" : <Sparkles className="h-3 w-3" />}
              </span>
              <div
                className={cn(
                  "max-w-[80%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap",
                  m.role === "user"
                    ? "bg-primary text-primary-foreground rounded-br-md"
                    : "bg-surface-muted rounded-bl-md",
                )}
              >
                {m.content}
              </div>
            </div>
          ))
        )}
        {sending && (
          <p className="text-muted-foreground pl-9 text-xs">Thinking…</p>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className="border-border flex items-center gap-2 border-t p-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything about your posture…"
          disabled={sending}
          className="border-border bg-surface-muted focus-visible:border-primary focus-visible:bg-card h-11 flex-1 rounded-full border px-4 text-sm transition outline-none"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="Send"
          className="bg-primary grid h-9 w-9 shrink-0 place-items-center rounded-full text-white transition hover:opacity-90 disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </Card>
  );
}

function Tab({
  on,
  go,
  icon,
  children,
}: {
  on: boolean;
  go: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={go}
      className={cn(
        "inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm font-semibold transition",
        on
          ? "border-primary text-primary"
          : "text-muted-foreground hover:text-foreground border-transparent",
      )}
    >
      {icon}
      {children}
    </button>
  );
}
