"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileText, Loader2 } from "lucide-react";
import { Card } from "@/components/ui";
import {
  NOTICE_LANGUAGES,
  NOTICE_SECTION_LABELS,
} from "@/lib/governance/privacy-notice";
import type { NoticeTextRow } from "@/lib/governance/privacy-notice-queries";

const labelFor = (code: string) =>
  NOTICE_LANGUAGES.find((l) => l.code === code)?.label ?? code;

type DisplayText = {
  purposesData: string;
  rights: string;
  grievance: string;
};

export function NoticeEmbed({
  texts,
  publicToken,
  orgName,
  version,
}: {
  texts: NoticeTextRow[];
  publicToken: string;
  orgName: string;
  version: number;
}) {
  const allCodes = useMemo(() => NOTICE_LANGUAGES.map((l) => l.code), []);

  const savedByLang = useMemo(() => {
    const map = new Map<string, NoticeTextRow>();
    for (const t of texts) {
      const complete =
        !!t.purposesData.trim() && !!t.rights.trim() && !!t.grievance.trim();
      if (complete) map.set(t.language, t);
    }
    return map;
  }, [texts]);

  const [displayed, setDisplayed] = useState<Map<string, DisplayText>>(() => {
    const map = new Map<string, DisplayText>();
    for (const t of texts) {
      if (
        !!t.purposesData.trim() &&
        !!t.rights.trim() &&
        !!t.grievance.trim()
      ) {
        map.set(t.language, {
          purposesData: t.purposesData,
          rights: t.rights,
          grievance: t.grievance,
        });
      }
    }
    return map;
  });

  const [loadingLangs, setLoadingLangs] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<Map<string, string>>(new Map());
  const requestIdRef = useRef(0);

  const loadLanguage = useCallback(
    async (nextLang: string) => {
      const saved = savedByLang.get(nextLang);
      if (saved) {
        setDisplayed((prev) =>
          new Map(prev).set(nextLang, {
            purposesData: saved.purposesData,
            rights: saved.rights,
            grievance: saved.grievance,
          }),
        );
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

        const data = (await res.json()) as {
          purposesData: string;
          rights: string;
          grievance: string;
        };
        if (reqId !== requestIdRef.current) return;

        setDisplayed((prev) => new Map(prev).set(nextLang, data));
        setLoadingLangs((prev) => {
          const next = new Set(prev);
          next.delete(nextLang);
          return next;
        });
      } catch {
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

  useEffect(() => {
    const missing = allCodes.filter(
      (code) =>
        code !== "en" &&
        !savedByLang.has(code) &&
        !displayed.has(code) &&
        !loadingLangs.has(code),
    );
    if (missing.length > 0) {
      const timer = window.setTimeout(() => {
        for (const lang of missing) void loadLanguage(lang);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [allCodes, savedByLang, displayed, loadingLangs, loadLanguage]);

  const orderedLangs = useMemo(() => {
    const en = allCodes.includes("en") ? ["en"] : [];
    const others = allCodes.filter((c) => c !== "en");
    return [...en, ...others];
  }, [allCodes]);

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="bg-primary text-primary-foreground grid h-9 w-9 place-items-center rounded-lg">
          <FileText className="h-4.5 w-4.5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">
            {orgName} · Privacy notice
          </h1>
          <p className="text-muted-foreground text-xs">
            Notice to data principals under §5 of the DPDP Act, 2023 · v
            {version}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {orderedLangs.map((langCode) => {
          const text = displayed.get(langCode);
          const loading = loadingLangs.has(langCode);
          const error = errors.get(langCode);

          if (loading && !text) {
            return (
              <Card key={langCode} className="p-3">
                <div className="text-muted-foreground flex items-center gap-2 text-sm">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Loading {labelFor(langCode)}…</span>
                </div>
              </Card>
            );
          }

          if (error && !text) {
            return (
              <Card key={langCode} className="p-3">
                <p className="text-sm font-medium">{labelFor(langCode)}</p>
                <p className="text-destructive mt-1 text-xs" role="alert">
                  {error}{" "}
                  <button
                    type="button"
                    className="underline"
                    onClick={() => loadLanguage(langCode)}
                  >
                    Retry
                  </button>
                </p>
              </Card>
            );
          }

          if (!text) return null;

          return (
            <Card key={langCode} padded={false} className="p-3">
              <p className="text-text-secondary mb-2 text-xs font-medium">
                {labelFor(langCode)}
              </p>
              <div className="space-y-2">
                <div>
                  <p className="text-text-secondary text-[10px] font-semibold tracking-wider uppercase">
                    {NOTICE_SECTION_LABELS.purposesData}
                  </p>
                  <p className="text-text-secondary mt-0.5 text-xs whitespace-pre-wrap">
                    {text.purposesData}
                  </p>
                </div>
                <div>
                  <p className="text-text-secondary text-[10px] font-semibold tracking-wider uppercase">
                    {NOTICE_SECTION_LABELS.rights}
                  </p>
                  <p className="text-text-secondary mt-0.5 text-xs whitespace-pre-wrap">
                    {text.rights}
                  </p>
                </div>
                <div>
                  <p className="text-text-secondary text-[10px] font-semibold tracking-wider uppercase">
                    {NOTICE_SECTION_LABELS.grievance}
                  </p>
                  <p className="text-text-secondary mt-0.5 text-xs whitespace-pre-wrap">
                    {text.grievance}
                  </p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
