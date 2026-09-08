/**
 * Persist AI translations of the English §5 notice into PrivacyNoticeText
 * rows on publish. Public readers then load from DB — no per-view AI cost.
 */

import { prisma } from "@/lib/prisma";
import { aiEnabled } from "@/lib/ai/adapter";
import {
  NOTICE_LANGUAGES,
  noticeItemsComplete,
  type NoticeTextLike,
} from "./privacy-notice";
import { translateNoticeWithAi } from "./notice-translate";
import { encodeNoticeField } from "./notice-field-codec";

export type PersistTranslationsResult = {
  ok: true;
  translated: string[];
  failed: { language: string; error: string }[];
};

/**
 * Translate English notice into every non-English NOTICE_LANGUAGES code and
 * upsert PrivacyNoticeText rows. Deletes stale non-English rows first.
 */
export async function persistNoticeTranslations(input: {
  noticeId: string;
  english: NoticeTextLike;
  targetLanguages?: string[];
}): Promise<PersistTranslationsResult | { ok: false; error: string }> {
  if (!noticeItemsComplete(input.english)) {
    return { ok: false, error: "English notice is incomplete" };
  }

  const allowedCodes = input.targetLanguages?.length
    ? new Set(input.targetLanguages)
    : null;

  const targets = NOTICE_LANGUAGES.filter(
    (l) => l.code !== "en" && (!allowedCodes || allowedCodes.has(l.code)),
  ).map((l) => l.code);

  // Translations are best-effort: the English notice is the §5 requirement and
  // must always be publishable. Without an AI provider (or if every language
  // fails), we still succeed with English only — and we DON'T wipe any existing
  // translations, so a failed republish never destroys good copy.
  if (!aiEnabled) {
    return {
      ok: true,
      translated: [],
      failed: targets.map((language) => ({
        language,
        error: "AI provider not configured",
      })),
    };
  }

  const translated: string[] = [];
  const failed: { language: string; error: string }[] = [];

  // Sequential to avoid bursting the LLM rate limit on publish. Upsert per
  // language so a language that fails keeps its previously-saved translation.
  for (const lang of targets) {
    try {
      const parts = await translateNoticeWithAi(input.english, lang);
      if (!parts) {
        failed.push({
          language: lang,
          error: "AI returned no translation",
        });
        continue;
      }

      const data = {
        purposesData: encodeNoticeField(
          parts.labels.purposesData,
          parts.purposesData,
        ),
        rights: encodeNoticeField(parts.labels.rights, parts.rights),
        grievance: encodeNoticeField(parts.labels.grievance, parts.grievance),
      };
      await prisma.privacyNoticeText.upsert({
        where: {
          noticeId_language: { noticeId: input.noticeId, language: lang },
        },
        create: { noticeId: input.noticeId, language: lang, ...data },
        update: data,
      });
      translated.push(lang);
    } catch (e) {
      failed.push({
        language: lang,
        error: e instanceof Error ? e.message : "Translation failed",
      });
    }
  }

  return { ok: true, translated, failed };
}

/** Remove non-English rows when English source changes (draft). */
export async function clearNoticeTranslations(noticeId: string): Promise<void> {
  await prisma.privacyNoticeText.deleteMany({
    where: { noticeId, language: { not: "en" } },
  });
}
