"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Globe, Send, Link2, Trash2 } from "lucide-react";
import { Card, Button, StatusChip } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";
import { NOTICE_LANGUAGES } from "@/lib/governance/privacy-notice";
import type {
  PrivacyNoticeRow,
  NoticeTextRow,
} from "@/lib/governance/privacy-notice-queries";
import type { PrivacyNoticeReadiness } from "@/lib/governance/privacy-notice";

const cls =
  "border-border focus:ring-primary/30 w-full rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

const emptyText = (language: string): NoticeTextRow => ({
  language,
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
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "Failed");
      }
      toast.success("Done");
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
              Publish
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
  const [lang, setLang] = useState("en");
  const [busy, setBusy] = useState(false);

  const existing =
    notice?.texts.find((t) => t.language === lang) ?? emptyText(lang);
  const [form, setForm] = useState({
    purposesData: existing.purposesData,
    rights: existing.rights,
    grievance: existing.grievance,
  });

  // Reload the editor fields when the selected language changes.
  function switchLang(next: string) {
    const t = notice?.texts.find((x) => x.language === next) ?? emptyText(next);
    setLang(next);
    setForm({
      purposesData: t.purposesData,
      rights: t.rights,
      grievance: t.grievance,
    });
  }

  async function save() {
    setBusy(true);
    try {
      const res = await fetch("/api/governance/notice", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ language: lang, ...form }),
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

  async function removeLang() {
    if (!confirm(`Remove the ${lang} rendering?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/governance/notice?language=${lang}`, {
        method: "DELETE",
        credentials: "include",
        headers: csrfHeaders(),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Removed");
      switchLang("en");
      router.refresh();
    } catch {
      toast.error("Failed");
    } finally {
      setBusy(false);
    }
  }

  const filledLangs = new Set(notice?.texts.map((t) => t.language) ?? []);

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          Language
        </span>
        <select
          value={lang}
          onChange={(e) => switchLang(e.target.value)}
          className="border-border rounded-md border px-2 py-1 text-sm"
        >
          {NOTICE_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
              {filledLangs.has(l.code) ? " ✓" : ""}
            </option>
          ))}
        </select>
        {lang !== "en" && filledLangs.has(lang) && (
          <button
            disabled={busy}
            onClick={removeLang}
            className="text-text-tertiary hover:text-danger inline-flex items-center gap-1 text-xs"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove
          </button>
        )}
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
            Save {NOTICE_LANGUAGES.find((l) => l.code === lang)?.label ?? lang}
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
