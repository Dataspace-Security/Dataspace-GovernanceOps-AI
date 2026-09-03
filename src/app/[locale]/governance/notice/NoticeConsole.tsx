"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Globe, Send, Link2, Languages, Check } from "lucide-react";
import { Card, Button, StatusChip } from "@/components/ui";
import { EmbedCodeSection } from "@/components/governance/EmbedCodeSection";
import { csrfHeaders } from "@/lib/csrf";
import type {
  PrivacyNoticeRow,
  NoticeTextRow,
} from "@/lib/governance/privacy-notice-queries";
import type { PrivacyNoticeReadiness } from "@/lib/governance/privacy-notice";
import {
  NOTICE_LANGUAGES,
  NOTICE_SECTION_LABELS,
} from "@/lib/governance/privacy-notice";
import { isNoticeLanguageCode } from "@/lib/governance/notice-translate";
import { decodeNoticeTextRow } from "@/lib/governance/notice-field-codec";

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
  baseUrl,
}: {
  summary: {
    notice: PrivacyNoticeRow | null;
    readiness: PrivacyNoticeReadiness;
  };
  locale: string;
  baseUrl: string;
}) {
  return (
    <div className="mt-6 flex flex-col gap-4">
      <PublishBar
        notice={summary.notice}
        readiness={summary.readiness}
        locale={locale}
        baseUrl={baseUrl}
      />
      <Editor key={summary.notice?.version ?? "new"} notice={summary.notice} />
    </div>
  );
}

function PublishBar({
  notice,
  readiness,
  locale,
  baseUrl,
}: {
  notice: PrivacyNoticeRow | null;
  readiness: PrivacyNoticeReadiness;
  locale: string;
  baseUrl: string;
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
    notice?.publicToken && notice?.publicEnabled
      ? `${baseUrl}/${locale}/notice/${notice.publicToken}`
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
            <Button
              size="sm"
              disabled={busy || !readiness.completeLanguages.includes("en")}
              onClick={() => act("publish")}
              title={
                readiness.completeLanguages.includes("en")
                  ? "Publish the notice"
                  : "Complete the English notice and save first"
              }
            >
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

      <EmbedCodeSection
        label="§5 Privacy Notice — embed on your website"
        embedUrl={
          notice?.publicToken
            ? `${baseUrl}/embed/notice/${notice.publicToken}`
            : null
        }
        title="Privacy Notice"
        notReadyMessage="Enable the public link above to generate your embed code."
      />
    </Card>
  );
}

function Editor({ notice }: { notice: PrivacyNoticeRow | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [selectedLangs, setSelectedLangs] = useState<string[]>([]);
  const [saveResult, setSaveResult] = useState<{
    translated: string[];
    failed: { language: string; error: string }[];
  } | null>(null);

  const englishRow =
    notice?.texts.find((t) => t.language === "en") ?? emptyEnglish();
  const [form, setForm] = useState(() => ({
    purposesData: englishRow.purposesData,
    rights: englishRow.rights,
    grievance: englishRow.grievance,
  }));

  async function save() {
    setBusy(true);
    setSaveResult(null);
    try {
      const ta = (sel: string) => {
        const el = document.querySelector<HTMLTextAreaElement>(sel);
        return el?.value?.trim() ?? "";
      };
      const body: Record<string, unknown> = {
        language: "en" as const,
        purposesData:
          ta("textarea[data-field='purposesData']") || form.purposesData,
        rights: ta("textarea[data-field='rights']") || form.rights,
        grievance: ta("textarea[data-field='grievance']") || form.grievance,
      };
      if (selectedLangs.length > 0) {
        body.targetLanguages = selectedLangs;
      }
      const res = await fetch("/api/governance/notice", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "Failed");
      }
      const j = await res.json();
      const translated = j.translated ?? [];
      const failed = j.failed ?? [];
      setSaveResult({ translated, failed });

      const total = selectedLangs.length;
      const ok = translated.length;
      const bad = failed.length;
      if (total > 0 && bad > 0 && ok > 0) {
        toast.success(`Saved & translated · ${ok} of ${total} (${bad} failed)`);
      } else if (total > 0) {
        toast.success(`Saved & translated · ${ok} of ${total} languages`);
      } else {
        toast.success("Saved (no translations selected)");
      }
      if (bad > 0) {
        toast.error(`${bad} translation(s) failed — see details below`);
      }
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const toggleLang = (code: string) => {
    setSelectedLangs((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const langLabel = (code: string) =>
    NOTICE_LANGUAGES.find((l) => l.code === code)?.label ?? code;

  // Saved (non-English) translations, decoded for a read-only preview so admins
  // can see exactly what public visitors read in each language.
  const savedTranslations = (notice?.texts ?? [])
    .filter((t) => t.language !== "en")
    .map((t) => decodeNoticeTextRow(t))
    .sort((a, b) => langLabel(a.language).localeCompare(langLabel(b.language)));

  return (
    <Card>
      <div className="bg-primary/5 border-primary/20 mb-4 flex gap-3 rounded-md border p-3 text-sm">
        <Languages
          className="text-primary mt-0.5 h-4 w-4 shrink-0"
          aria-hidden
        />
        <p className="text-muted-foreground">
          Author the notice in{" "}
          <strong className="text-foreground">English only</strong>. When you{" "}
          <strong className="text-foreground">Publish</strong>, translations for
          Hindi and other languages are generated once and saved — visitors read
          from the database (no per-view AI cost).
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <Field
          label="Personal data & purposes — §5(1)"
          hint="What personal data you collect and the purposes for processing it."
          value={form.purposesData}
          onChange={(v) => setForm({ ...form, purposesData: v })}
          dataField="purposesData"
        />
        <Field
          label="Rights & withdrawal of consent"
          hint="How the data principal can exercise their rights and withdraw consent."
          value={form.rights}
          onChange={(v) => setForm({ ...form, rights: v })}
          dataField="rights"
        />
        <Field
          label="Grievance redressal & the Board"
          hint="How to raise a grievance and how to complain to the Data Protection Board."
          value={form.grievance}
          onChange={(v) => setForm({ ...form, grievance: v })}
          dataField="grievance"
        />

        {/* Language selection checkboxes */}
        <div className="border-border rounded-md border p-3">
          <p className="text-text-secondary mb-2 flex items-center gap-1.5 text-xs font-semibold">
            <Languages className="h-3.5 w-3.5" />
            Translate into languages (saved with the English notice)
          </p>
          <div className="flex flex-wrap gap-3">
            {NOTICE_LANGUAGES.filter((l) => l.code !== "en").map((l) => (
              <label
                key={l.code}
                className="flex cursor-pointer items-center gap-1.5 text-xs"
              >
                <input
                  type="checkbox"
                  checked={selectedLangs.includes(l.code)}
                  onChange={() => toggleLang(l.code)}
                  disabled={busy}
                  className="text-primary focus:ring-primary rounded border-gray-300"
                />
                {l.label}
              </label>
            ))}
          </div>
          <p className="text-text-tertiary mt-1.5 text-[11px]">
            {selectedLangs.length > 0
              ? `${selectedLangs.length} selected`
              : "No translations selected — check languages above to translate on save"}
          </p>
        </div>

        <div>
          <Button onClick={save} disabled={busy}>
            {busy ? "Saving…" : "Save & Translate"}
          </Button>
        </div>

        {/* Translation results */}
        {saveResult && (
          <div className="border-border rounded-md border p-3">
            <p className="text-text-secondary mb-2 text-xs font-semibold">
              Translation results
            </p>
            {saveResult.translated.length > 0 && (
              <div className="mb-1">
                <span className="text-xs font-medium text-green-600 dark:text-green-400">
                  <Check className="mr-1 inline h-3 w-3" />
                  Saved ({saveResult.translated.length}):
                </span>
                <span className="ml-1 text-xs">
                  {saveResult.translated.map((c) => langLabel(c)).join(", ")}
                </span>
              </div>
            )}
            {saveResult.failed.length > 0 && (
              <div>
                <span className="text-xs font-medium text-red-600 dark:text-red-400">
                  Failed ({saveResult.failed.length}):
                </span>
                <ul className="mt-0.5 space-y-0.5">
                  {saveResult.failed.map((f) => (
                    <li key={f.language} className="text-xs text-red-500">
                      {langLabel(f.language)}: {f.error}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Saved translations — read-only view of what public visitors read */}
        {savedTranslations.length > 0 && (
          <div className="border-border overflow-hidden rounded-md border">
            <p className="text-text-secondary border-border flex items-center gap-1.5 border-b px-3 py-2 text-xs font-semibold">
              <Languages className="h-3.5 w-3.5" />
              Saved translations ({savedTranslations.length}) — what public
              visitors read
            </p>
            <div className="divide-border divide-y">
              {savedTranslations.map((t) => (
                <details key={t.language} className="group px-3 py-2">
                  <summary className="flex cursor-pointer items-center justify-between text-sm font-semibold">
                    {langLabel(t.language)}
                    <span className="text-text-tertiary text-xs font-normal group-open:hidden">
                      Show
                    </span>
                  </summary>
                  <div className="mt-2 space-y-2.5">
                    {(["purposesData", "rights", "grievance"] as const).map(
                      (k) => (
                        <div key={k}>
                          <p className="text-text-tertiary text-xs font-semibold">
                            {t.labels?.[k] ?? NOTICE_SECTION_LABELS[k]}
                          </p>
                          <p className="text-muted-foreground text-sm whitespace-pre-wrap">
                            {t[k]}
                          </p>
                        </div>
                      ),
                    )}
                  </div>
                </details>
              ))}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

function Field({
  label,
  hint,
  value,
  onChange,
  dataField,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
  dataField?: string;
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
        data-field={dataField}
      />
    </div>
  );
}
