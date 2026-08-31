"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Card } from "@/components/ui";
import {
  NOTICE_LANGUAGES,
  NOTICE_SECTION_LABELS,
  noticeItemsComplete,
} from "@/lib/governance/privacy-notice";
import type { NoticeTextRow } from "@/lib/governance/privacy-notice-queries";

const labelFor = (code: string) =>
  NOTICE_LANGUAGES.find((l) => l.code === code)?.label ?? code;

type DisplayText = {
  purposesData: string;
  rights: string;
  grievance: string;
  labels: {
    purposesData: string;
    rights: string;
    grievance: string;
  };
};

type TranslateResponse = {
  language: string;
  mode: "saved" | "translated";
  purposesData: string;
  rights: string;
  grievance: string;
  labels: DisplayText["labels"];
};

function fromSavedRow(row: NoticeTextRow): DisplayText {
  return {
    purposesData: row.purposesData,
    rights: row.rights,
    grievance: row.grievance,
    labels: row.labels ?? { ...NOTICE_SECTION_LABELS },
  };
}

function LanguageBlock({
  langCode,
  text,
  loading,
  error,
  onRetry,
}: {
  langCode: string;
  text: DisplayText | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  if (loading && !text) {
    return (
      <Card className="p-4">
        <div className="text-muted-foreground flex items-center gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading {labelFor(langCode)} translation…</span>
        </div>
      </Card>
    );
  }

  if (error && !text) {
    return (
      <Card className="p-4">
        <h3 className="text-sm font-semibold">{labelFor(langCode)}</h3>
        <p className="text-destructive mt-1 text-sm" role="alert">
          {error}{" "}
          <button type="button" className="underline" onClick={onRetry}>
            Retry
          </button>
        </p>
      </Card>
    );
  }

  if (!text) return null;

  return (
    <Card className="p-4">
      <h3 className="text-sm font-semibold">{labelFor(langCode)}</h3>
      <div className="mt-3 flex flex-col gap-3">
        <div>
          <h4 className="text-text-tertiary text-xs font-bold tracking-wide uppercase">
            {text.labels.purposesData}
          </h4>
          <p className="text-text-secondary mt-1 text-sm whitespace-pre-wrap">
            {text.purposesData}
          </p>
        </div>
        <div>
          <h4 className="text-text-tertiary text-xs font-bold tracking-wide uppercase">
            {text.labels.rights}
          </h4>
          <p className="text-text-secondary mt-1 text-sm whitespace-pre-wrap">
            {text.rights}
          </p>
        </div>
        <div>
          <h4 className="text-text-tertiary text-xs font-bold tracking-wide uppercase">
            {text.labels.grievance}
          </h4>
          <p className="text-text-secondary mt-1 text-sm whitespace-pre-wrap">
            {text.grievance}
          </p>
        </div>
      </div>
    </Card>
  );
}

function resolveInitialLang(
  allCodes: string[],
  initialLang?: string | null,
  pageLocale?: string,
): string {
  if (initialLang && allCodes.includes(initialLang)) return initialLang;
  if (pageLocale && allCodes.includes(pageLocale)) return pageLocale;
  return "en";
}

/**
 * Public notice viewer. Prefers translations stored at publish time (DB);
 * falls back to on-demand AI only when a language row is missing.
 */
export function NoticeViewer({
  texts,
  publicToken,
  initialLang,
  pageLocale,
}: {
  texts: NoticeTextRow[];
  publicToken: string;
  initialLang?: string | null;
  pageLocale?: string;
}) {
  const allCodes = useMemo(() => NOTICE_LANGUAGES.map((l) => l.code), []);

  const savedByLang = useMemo(() => {
    const map = new Map<string, NoticeTextRow>();
    for (const t of texts) {
      if (noticeItemsComplete(t)) map.set(t.language, t);
    }
    return map;
  }, [texts]);

  const [lang, setLang] = useState(() =>
    resolveInitialLang(allCodes, initialLang, pageLocale),
  );

  const [displayed, setDisplayed] = useState<Map<string, DisplayText>>(() => {
    const map = new Map<string, DisplayText>();
    for (const t of texts) {
      if (noticeItemsComplete(t)) {
        map.set(t.language, fromSavedRow(t));
      }
    }
    return map;
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingLangs, setLoadingLangs] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<Map<string, string>>(new Map());
  const requestIdRef = useRef(0);

  const loadLanguage = useCallback(
    async (nextLang: string) => {
      const saved = savedByLang.get(nextLang);
      if (saved) {
        const text = fromSavedRow(saved);
        setDisplayed((prev) => new Map(prev).set(nextLang, text));
        setLoading(false);
        setError(null);
        return;
      }

      setLoadingLangs((prev) => new Set(prev).add(nextLang));
      setErrors((prev) => {
        const next = new Map(prev);
        next.delete(nextLang);
        return next;
      });

      const reqId = ++requestIdRef.current;

      try {
        const res = await fetch(
          `/api/notice/${encodeURIComponent(publicToken)}/translate?lang=${encodeURIComponent(nextLang)}`,
        );
        if (reqId !== requestIdRef.current) return;

        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          setErrors((prev) =>
            new Map(prev).set(
              nextLang,
              body?.error ?? "Could not load this language",
            ),
          );
          setLoadingLangs((prev) => {
            const next = new Set(prev);
            next.delete(nextLang);
            return next;
          });
          return;
        }

        const data = (await res.json()) as TranslateResponse;
        if (reqId !== requestIdRef.current) return;

        setDisplayed((prev) => {
          const next = new Map(prev);
          next.set(nextLang, {
            purposesData: data.purposesData,
            rights: data.rights,
            grievance: data.grievance,
            labels: data.labels,
          });
          return next;
        });
        setLoadingLangs((prev) => {
          const next = new Set(prev);
          next.delete(nextLang);
          return next;
        });
      } catch {
        if (reqId !== requestIdRef.current) return;
        setErrors((prev) =>
          new Map(prev).set(nextLang, "Could not load this language"),
        );
        setLoadingLangs((prev) => {
          const next = new Set(prev);
          next.delete(nextLang);
          return next;
        });
      }
    },
    [publicToken, savedByLang],
  );

  // Auto-translate any non-English language that's missing from saved rows
  useEffect(() => {
    const missing = allCodes.filter(
      (code) => code !== "en" && !savedByLang.has(code) && !displayed.has(code),
    );
    if (missing.length > 0) {
      const timer = window.setTimeout(() => {
        for (const lang of missing) void loadLanguage(lang);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [allCodes, savedByLang, displayed, loadLanguage]);

  // Build ordered list: English first, then all other saved/loading languages
  const orderedLangs = useMemo(() => {
    const en = allCodes.includes("en") ? ["en"] : [];
    const others = allCodes.filter((c) => c !== "en");
    return [...en, ...others];
  }, [allCodes]);

  const visibleCount = orderedLangs.filter((c) => displayed.has(c)).length;
  const loadingCount = loadingLangs.size;

  return (
    <div className="mt-6 flex flex-col gap-4">
      <div className="text-text-secondary flex items-center gap-3 text-xs">
        <span className="font-medium">
          Showing {visibleCount} language{visibleCount !== 1 ? "s" : ""}
          {loadingCount > 0 && (
            <span className="text-muted-foreground ml-1">
              ({loadingCount} translating…)
            </span>
          )}
        </span>
        {loading && (
          <span
            className="text-muted-foreground inline-flex items-center gap-1.5 text-xs"
            aria-live="polite"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Loading…
          </span>
        )}
      </div>

      <div className="flex flex-col gap-4">
        {orderedLangs.map((langCode) => {
          const retry = () => {
            setErrors((prev) => {
              const next = new Map(prev);
              next.delete(langCode);
              return next;
            });
            void loadLanguage(langCode);
          };

          return (
            <LanguageBlock
              key={langCode}
              langCode={langCode}
              text={displayed.get(langCode) ?? null}
              loading={loadingLangs.has(langCode)}
              error={errors.get(langCode) ?? null}
              onRetry={retry}
            />
          );
        })}
      </div>
    </div>
  );
}
