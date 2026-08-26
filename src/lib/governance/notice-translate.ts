import { createHash } from "crypto";
import { z } from "zod";
import { getOpenAiApiKey, llmJson, aiEnabled } from "@/lib/ai/adapter";
import {
  NOTICE_LANGUAGES,
  NOTICE_SECTION_LABELS,
  noticeItemsComplete,
  type NoticeTextLike,
} from "./privacy-notice";

/** Translated notice body + section headings for one target language. */
export type TranslatedNoticeParts = {
  purposesData: string;
  rights: string;
  grievance: string;
  labels: {
    purposesData: string;
    rights: string;
    grievance: string;
  };
};

const TranslatedSchema = z.object({
  purposesData: z.string().min(1).max(8000),
  rights: z.string().min(1).max(8000),
  grievance: z.string().min(1).max(8000),
  labels: z.object({
    purposesData: z.string().min(1).max(200),
    rights: z.string().min(1).max(200),
    grievance: z.string().min(1).max(200),
  }),
});

const LANG_NAME = Object.fromEntries(
  NOTICE_LANGUAGES.map((l) => [l.code, l.label]),
) as Record<string, string>;

/** Prefer English when complete; otherwise the first complete language row. */
export function pickSourceNoticeText(
  texts: NoticeTextLike[],
): NoticeTextLike | null {
  const complete = texts.filter(noticeItemsComplete);
  if (complete.length === 0) return null;
  return complete.find((t) => t.language === "en") ?? complete[0] ?? null;
}

export function isNoticeLanguageCode(code: string): boolean {
  return NOTICE_LANGUAGES.some((l) => l.code === code);
}

function sourceFingerprint(source: NoticeTextLike): string {
  return createHash("sha256")
    .update(
      [
        source.language,
        source.purposesData,
        source.rights,
        source.grievance,
      ].join("\0"),
    )
    .digest("hex")
    .slice(0, 24);
}

type CacheEntry = { at: number; value: TranslatedNoticeParts };
const CACHE_TTL_MS = 60 * 60 * 1000;
const CACHE_MAX = 200;
const translationCache = new Map<string, CacheEntry>();

function cacheGet(key: string): TranslatedNoticeParts | null {
  const hit = translationCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    translationCache.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(key: string, value: TranslatedNoticeParts): void {
  if (translationCache.size >= CACHE_MAX) {
    const oldest = translationCache.keys().next().value;
    if (oldest) translationCache.delete(oldest);
  }
  translationCache.set(key, { at: Date.now(), value });
}

/** Test helper — clears the in-memory translation cache. */
export function _resetNoticeTranslateCacheForTests(): void {
  translationCache.clear();
}

export function translationCacheKey(
  token: string,
  version: number,
  source: NoticeTextLike,
  targetLang: string,
): string {
  return `${token}:${version}:${sourceFingerprint(source)}:${targetLang}`;
}

/**
 * Translate the three §5 notice fields (+ section labels) into `targetLang`.
 * Returns null when AI is disabled or the model output fails validation.
 */
export async function translateNoticeWithAi(
  source: NoticeTextLike,
  targetLang: string,
): Promise<TranslatedNoticeParts | null> {
  const targetName = LANG_NAME[targetLang] ?? targetLang;
  const sourceName = LANG_NAME[source.language] ?? source.language;

  const out = await llmJson({
    system: `You are a professional legal translator for Indian privacy notices under the DPDP Act.
Translate the privacy notice fields and section headings into the target language.
Preserve meaning, legal sense, and any statute references (e.g. §5). Do not add or omit obligations.
Output JSON with keys purposesData, rights, grievance, and labels { purposesData, rights, grievance }.
Keep translations natural for a public data-principal audience.`,
    user: JSON.stringify({
      sourceLanguage: sourceName,
      targetLanguage: targetName,
      targetCode: targetLang,
      sourceLabels: NOTICE_SECTION_LABELS,
      purposesData: source.purposesData,
      rights: source.rights,
      grievance: source.grievance,
    }),
    schema: TranslatedSchema,
    maxTokens: 3500,
    temperature: 0.1,
    timeoutMs: 45_000,
  });

  return out;
}

/**
 * Resolve display text for a target language: use a complete saved row when
 * present; otherwise translate from the preferred source (cached in-memory).
 */
export async function resolveNoticeForLanguage(input: {
  token: string;
  version: number;
  texts: NoticeTextLike[];
  targetLang: string;
}): Promise<
  | { ok: true; mode: "saved" | "translated"; text: TranslatedNoticeParts }
  | { ok: false; error: string; status: number }
> {
  const { token, version, texts, targetLang } = input;

  if (!isNoticeLanguageCode(targetLang)) {
    return { ok: false, error: "Unsupported language", status: 422 };
  }

  // Prefer a complete DB row (English source or translations stored on publish).
  const saved = texts.find(
    (t) => t.language === targetLang && noticeItemsComplete(t),
  );
  if (saved) {
    const withLabels = saved as NoticeTextLike & {
      labels?: TranslatedNoticeParts["labels"] | null;
    };
    return {
      ok: true,
      mode: "saved",
      text: {
        purposesData: saved.purposesData,
        rights: saved.rights,
        grievance: saved.grievance,
        labels: withLabels.labels ?? { ...NOTICE_SECTION_LABELS },
      },
    };
  }

  const source = pickSourceNoticeText(texts);
  if (!source) {
    return { ok: false, error: "No source notice text", status: 404 };
  }

  if (source.language === targetLang) {
    return {
      ok: true,
      mode: "saved",
      text: {
        purposesData: source.purposesData,
        rights: source.rights,
        grievance: source.grievance,
        labels: { ...NOTICE_SECTION_LABELS },
      },
    };
  }

  // Fallback: on-demand AI only when publish did not store this language yet.
  const key = translationCacheKey(token, version, source, targetLang);
  const cached = cacheGet(key);
  if (cached) {
    return { ok: true, mode: "translated", text: cached };
  }

  if (!aiEnabled) {
    return {
      ok: false,
      error:
        "This language is not stored yet. Republish the notice with an AI provider configured (ANTHROPIC_API_KEY or OPENAI_API_KEY) to generate translations.",
      status: 503,
    };
  }

  const translated = await translateNoticeWithAi(source, targetLang);
  if (!translated) {
    return {
      ok: false,
      error:
        "Translation unavailable: AI request failed. Check OPENAI_API_KEY, OPENAI_MODEL, and network access.",
      status: 503,
    };
  }

  cacheSet(key, translated);
  return { ok: true, mode: "translated", text: translated };
}
