"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Sparkles, Send, PencilLine } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { csrfHeaders } from "@/lib/csrf";

type Msg = { role: "user" | "assistant"; content: string };
type Draft = Record<string, unknown>;

/** Adaptive AI compliance interview → builds profile + scope → creates the assessment. */
export function InterviewChat({ onUseForm }: { onUseForm: () => void }) {
  const router = useRouter();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const profile = useRef<Draft>({});
  const scope = useRef<Draft>({});
  const scroller = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages, sending]);

  async function turn(history: Msg[]) {
    setSending(true);
    try {
      const res = await fetch("/api/ai/interview", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ messages: history }),
      });
      if (res.status === 503) {
        toast.error("AI Interview needs a Professional plan.");
        onUseForm();
        return;
      }
      const data = await res.json();
      if (data.disabled) {
        toast(data.reply ?? "AI unavailable — use the form.");
        onUseForm();
        return;
      }
      if (data.profile)
        profile.current = { ...profile.current, ...data.profile };
      if (data.scope) scope.current = { ...scope.current, ...data.scope };
      setMessages((m) => [...m, { role: "assistant", content: data.reply }]);
      if (data.done) await finalize();
    } catch {
      toast.error("Interview failed. Switching to the form.");
      onUseForm();
    } finally {
      setSending(false);
    }
  }

  async function send() {
    const text = input.trim();
    if (!text || sending) return;
    const next: Msg[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    await turn(next);
  }

  async function finalize() {
    setFinalizing(true);
    try {
      const p = profile.current;
      if (!p.name || !p.industrySector) {
        toast.error("Not enough detail captured — please use the form.");
        onUseForm();
        return;
      }
      const profileRes = await fetch("/api/compliance/profile", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify(p),
      });
      if (!profileRes.ok) throw new Error();
      const { profileId } = await profileRes.json();
      const s = scope.current;
      const aRes = await fetch("/api/compliance/assessment", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          profileId,
          frameworkIds: ["dpdp"],
          scope: {
            departments: s.departments ?? [],
            dataCategories: s.dataCategories ?? [],
            processingActivities: s.processingActivities ?? [],
            thirdPartyTypes: s.thirdPartyTypes ?? [],
          },
        }),
      });
      if (aRes.status === 503) {
        const d = await aRes.json().catch(() => ({}));
        toast.error(d.error ?? "Upgrade to run more assessments.");
        router.push("/billing");
        return;
      }
      if (!aRes.ok) throw new Error();
      const { assessmentId } = await aRes.json();
      toast.success("Assessment created from your interview");
      router.push(`/compliance/${assessmentId}`);
    } catch {
      toast.error("Couldn't finalise — please use the form.");
      onUseForm();
    } finally {
      setFinalizing(false);
    }
  }

  // Kick off the interview once (after the handlers above are defined).
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void turn([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mt-8">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-muted-foreground inline-flex items-center gap-1.5 text-sm font-semibold">
          <Sparkles className="text-primary h-4 w-4" /> AI Compliance Interview
        </p>
        <button
          type="button"
          onClick={onUseForm}
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm"
        >
          <PencilLine className="h-4 w-4" /> Use the form instead
        </button>
      </div>

      <Card padded={false} className="overflow-hidden">
        <div
          ref={scroller}
          className="max-h-[28rem] space-y-3 overflow-y-auto p-5"
        >
          {messages.length === 0 && sending && (
            <p className="text-muted-foreground text-sm">Starting interview…</p>
          )}
          {messages.map((m, i) => (
            <div
              key={i}
              className={cn(
                "flex",
                m.role === "user" ? "justify-end" : "justify-start",
              )}
            >
              <div
                className={cn(
                  "max-w-[80%] rounded-2xl px-4 py-2.5 text-sm",
                  m.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-surface-muted",
                )}
              >
                {m.content}
              </div>
            </div>
          ))}
          {sending && messages.length > 0 && (
            <p className="text-muted-foreground text-xs">Thinking…</p>
          )}
          {finalizing && (
            <p className="text-primary text-sm font-semibold">
              Building your assessment…
            </p>
          )}
        </div>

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
            placeholder="Type your reply…"
            disabled={sending || finalizing}
            className="border-border bg-card focus-visible:border-primary focus-visible:ring-ring/30 h-11 flex-1 rounded-full border px-4 text-sm outline-none focus-visible:ring-2"
          />
          <Button
            type="submit"
            disabled={sending || finalizing || !input.trim()}
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </Card>
    </div>
  );
}
