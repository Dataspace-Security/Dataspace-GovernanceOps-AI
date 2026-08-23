"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Globe, Send, Link2, Languages } from "lucide-react";
import { Card, Button, StatusChip } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";
import type {
  PrivacyNoticeRow,
  NoticeTextRow,
} from "@/lib/governance/privacy-notice-queries";
import type { PrivacyNoticeReadiness } from "@/lib/governance/privacy-notice";

const cls =
  "border-border focus:ring-primary/30 w-full rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

const emptyEnglish = (): NoticeTextRow => ({
  language: "en",
  purposesData: "",
  rights: "",
  grievance: "",
});

export function NoticeConsole({
  summary,
  locale,
}: {
  summary: {
    notice: PrivacyNoticeRow | null;
    readiness: PrivacyNoticeReadiness;
  };
  locale: string;
}) {
  return (
    <div className="mt-6 flex flex-col gap-4">
      <PublishBar notice={summary.notice} readiness={summary.readiness} locale={locale} />
      <Editor notice={summary.notice} />
    </div>
  );
}

function PublishBar({
  notice,
  readiness,
  locale,
}: {
  notice: PrivacyNoticeRow | null;
  readiness: PrivacyNoticeReadiness;
  locale: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function act(action: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/governance/notice", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ action }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(j.error ?? "Failed");
      }
      if (action === "publish") {
        const n = Array.isArray(j.translated) ? j.translated.length : 0;
        const failed = Array.isArray(j.failed) ? j.failed.length : 0;
        toast.success(
          failed > 0
            ? `Published · ${n} languages saved (${failed} failed)`
            : `Published · ${n} language translations saved`,
        );
      } else {
        toast.success("Done");
      }
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const publicUrl =
    notice?.publicToken && notice.publicEnabled
      ? `${typeof window !== "undefined" ? window.location.origin : ""}/${locale}/notice/${notice.publicToken}`
      : null;

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            §5 readiness
          </p>
          <div className="mt-1 flex items-center gap-2">
            <StatusChip tone={readiness.configured ? "ok" : "risk"}>
              {readiness.configured
                ? `Published · v${notice?.version ?? 1}`
                : `${readiness.missing.length} to address`}
            </StatusChip>
            {notice && (
              <span className="text-text-tertiary text-xs">
                Status: {notice.status}
                {notice.publishedAt ? ` · ${notice.publishedAt}` : ""}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {notice?.status === "published" ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => act("unpublish")}
            >
              Unpublish
            </Button>
          ) : (
            <Button size="sm" disabled={busy} onClick={() => act("publish")}>
              <Send className="mr-1.5 h-4 w-4" />
              {busy ? "Publishing…" : "Publish"}
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => act(notice?.publicEnabled ? "unshare" : "share")}
          >
            <Link2 className="mr-1.5 h-4 w-4" />
            {notice?.publicEnabled ? "Disable link" : "Public link"}
          </Button>
        </div>
      </div>

      {readiness.missing.length > 0 && (
        <ul className="text-muted-foreground mt-3 space-y-1 text-sm">
          {readiness.missing.map((m) => (
            <li key={m} className="flex items-start gap-2">
              <span className="text-danger mt-0.5">•</span>
              {m}
            </li>
          ))}
        </ul>
      )}

      {publicUrl && (
        <div className="border-border mt-3 flex items-center gap-2 rounded-md border border-dashed p-2 text-xs">
          <Globe className="text-text-tertiary h-3.5 w-3.5 shrink-0" />
          <a
            href={publicUrl}
            target="_blank"
            rel="noreferrer"
            className="text-primary truncate hover:underline"
          >
            {publicUrl}
          </a>
        </div>
      )}
    </Card>
  );
}

function Editor({ notice }: { notice: PrivacyNoticeRow | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const englishRow =
    notice?.texts.find((t) => t.language === "en") ?? emptyEnglish();
  const [form, setForm] = useState({
    purposesData: englishRow.purposesData,
    rights: englishRow.rights,
    grievance: englishRow.grievance,
  });

  useEffect(() => {
    const en = notice?.texts.find((t) => t.language === "en") ?? emptyEnglish();
    setForm({
      purposesData: en.purposesData,
      rights: en.rights,
      grievance: en.grievance,
    });
  }, [notice]);

  async function save() {
    setBusy(true);
    try {
      const res = await fetch("/api/governance/notice", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ language: "en", ...form }),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success(
        "Saved (notice set to draft — republish to publish changes)",
      );
      router.refresh();
    } catch {
      toast.error("Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="bg-primary/5 border-primary/20 mb-4 flex gap-3 rounded-md border p-3 text-sm">
        <Languages className="text-primary mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <p className="text-muted-foreground">
          Author the notice in <strong className="text-foreground">English only</strong>.
          When you <strong className="text-foreground">Publish</strong>, translations for
          Hindi and other languages are generated once and saved — visitors read from the
          database (no per-view AI cost).
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <Field
          label="Personal data & purposes — §5(1)"
          hint="What personal data you collect and the purposes for processing it."
          value={form.purposesData}
          onChange={(v) => setForm({ ...form, purposesData: v })}
        />
        <Field
          label="Rights & withdrawal of consent"
          hint="How the data principal can exercise their rights and withdraw consent."
          value={form.rights}
          onChange={(v) => setForm({ ...form, rights: v })}
        />
        <Field
          label="Grievance redressal & the Board"
          hint="How to raise a grievance and how to complain to the Data Protection Board."
          value={form.grievance}
          onChange={(v) => setForm({ ...form, grievance: v })}
        />
        <div>
          <Button disabled={busy} onClick={save}>
            Save English
          </Button>
        </div>
      </div>
    </Card>
  );
}

function Field({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="text-sm font-medium">{label}</label>
      <p className="text-text-tertiary mb-1 text-xs">{hint}</p>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        className={cls}
      />
    </div>
  );
}
