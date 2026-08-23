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

function fromEnglish(row: NoticeTextRow): DisplayText {
  return {
    purposesData: row.purposesData,
    rights: row.rights,
    grievance: row.grievance,
    labels: { ...NOTICE_SECTION_LABELS },
  };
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

/** Public notice viewer — English from DB; other languages via auto-translation. */
export function NoticeViewer({
  texts,
  publicToken,
  initialLang,
  pageLocale,
}: {
  texts: NoticeTextRow[];
  publicToken: string;
  /** Optional `?lang=` from the URL. */
  initialLang?: string | null;
  /** App locale from the URL (`/hi/...`) — used when `?lang=` is absent. */
  pageLocale?: string;
}) {
  const allCodes = useMemo(() => NOTICE_LANGUAGES.map((l) => l.code), []);

  const englishRow = useMemo(
    () => texts.find((t) => t.language === "en" && noticeItemsComplete(t)) ?? null,
    [texts],
  );

  const [lang, setLang] = useState(() =>
    resolveInitialLang(allCodes, initialLang, pageLocale),
  );

  const [display, setDisplay] = useState<DisplayText | null>(() => {
    if (lang === "en" && englishRow) return fromEnglish(englishRow);
    return null;
  });
  const [loading, setLoading] = useState(() => lang !== "en" || !englishRow);
  const [error, setError] = useState<string | null>(null);

  const cacheRef = useRef<Map<string, DisplayText>>(new Map());
  const requestIdRef = useRef(0);

  const loadLanguage = useCallback(
    async (nextLang: string) => {
      if (nextLang === "en" && englishRow) {
        const text = fromEnglish(englishRow);
        cacheRef.current.set("en", text);
        setDisplay(text);
        setLoading(false);
        setError(null);
        return;
      }

      const cached = cacheRef.current.get(nextLang);
      if (cached) {
        setDisplay(cached);
        setLoading(false);
        setError(null);
        return;
      }

      const reqId = ++requestIdRef.current;
      setLoading(true);
      setError(null);

      try {
        const res = await fetch(
          `/api/notice/${encodeURIComponent(publicToken)}/translate?lang=${encodeURIComponent(nextLang)}`,
        );
        if (reqId !== requestIdRef.current) return;

        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          setError(body?.error ?? "Could not load this language");
          setLoading(false);
          return;
        }

        const data = (await res.json()) as TranslateResponse;
        if (reqId !== requestIdRef.current) return;

        const text: DisplayText = {
          purposesData: data.purposesData,
          rights: data.rights,
          grievance: data.grievance,
          labels: data.labels,
        };
        cacheRef.current.set(nextLang, text);
        setDisplay(text);
        setLoading(false);
        setError(null);
      } catch {
        if (reqId !== requestIdRef.current) return;
        setError("Could not load this language");
        setLoading(false);
      }
    },
    [publicToken, englishRow],
  );

  useEffect(() => {
    void loadLanguage(lang);
  }, [lang, loadLanguage]);

  function selectLang(next: string) {
    setLang(next);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("lang", next);
    window.history.replaceState(null, "", url.toString());
  }

  return (
    <div className="mt-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          Language
        </span>
        <select
          value={lang}
          onChange={(e) => selectLang(e.target.value)}
          aria-label="Notice language"
          className="border-border rounded-md border px-2 py-1 text-sm"
        >
          {NOTICE_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {labelFor(l.code)}
              {l.code !== "en" ? " · auto" : ""}
            </option>
          ))}
        </select>
        {loading && (
          <span
            className="text-muted-foreground inline-flex items-center gap-1.5 text-xs"
            aria-live="polite"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Translating…
          </span>
        )}
      </div>

      {error && (
        <p className="text-destructive text-sm" role="alert">
          {error}{" "}
          <button
            type="button"
            className="underline"
            onClick={() => void loadLanguage(lang)}
          >
            Retry
          </button>
        </p>
      )}

      {display && (
        <div
          className={
            loading ? "pointer-events-none opacity-60 transition-opacity" : ""
          }
          aria-busy={loading}
        >
          <div className="flex flex-col gap-4">
            <Item
              title={display.labels.purposesData}
              body={display.purposesData}
            />
            <Item title={display.labels.rights} body={display.rights} />
            <Item title={display.labels.grievance} body={display.grievance} />
          </div>
        </div>
      )}

      {!display && loading && (
        <div className="text-muted-foreground flex items-center gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading notice…
        </div>
      )}
    </div>
  );
}

function Item({ title, body }: { title: string; body: string }) {
  return (
    <Card>
      <h2 className="text-sm font-bold">{title}</h2>
      <p className="text-muted-foreground mt-2 text-sm whitespace-pre-wrap">
        {body}
      </p>
    </Card>
  );
}
