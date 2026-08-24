/**
 * Persist AI translations of the English §5 notice into PrivacyNoticeText
 * rows on publish. Public readers then load from DB — no per-view AI cost.
 */

import { prisma } from "@/lib/prisma";
import { getOpenAiApiKey } from "@/lib/ai/adapter";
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

  if (!getOpenAiApiKey()) {
    return {
      ok: false,
      error:
        "OPENAI_API_KEY is required to generate notice translations on publish. Set it in .env and restart the server.",
    };
  }

  const allowedCodes = input.targetLanguages?.length
    ? new Set(input.targetLanguages)
    : null;

  const targets = NOTICE_LANGUAGES.filter(
    (l) => l.code !== "en" && (!allowedCodes || allowedCodes.has(l.code)),
  ).map((l) => l.code);


  // Drop previous auto-translations so republish never leaves stale copy.
  await prisma.privacyNoticeText.deleteMany({
    where: {
      noticeId: input.noticeId,
      language: { not: "en" },
    },
  });

  const translated: string[] = [];
  const failed: { language: string; error: string }[] = [];

  // Sequential to avoid bursting the LLM rate limit on publish.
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

      await prisma.privacyNoticeText.create({
        data: {
          noticeId: input.noticeId,
          language: lang,
          purposesData: encodeNoticeField(
            parts.labels.purposesData,
            parts.purposesData,
          ),
          rights: encodeNoticeField(parts.labels.rights, parts.rights),
          grievance: encodeNoticeField(
            parts.labels.grievance,
            parts.grievance,
          ),
        },
      });
      translated.push(lang);
    } catch (e) {
      failed.push({
        language: lang,
        error: e instanceof Error ? e.message : "Translation failed",
      });
    }
  }

  if (translated.length === 0 && failed.length > 0) {
    return {
      ok: false,
      error: `Could not translate notice into any language. First error (${failed[0]?.language}): ${failed[0]?.error}`,
    };
  }

  return { ok: true, translated, failed };
}

/** Remove non-English rows when English source changes (draft). */
export async function clearNoticeTranslations(noticeId: string): Promise<void> {
  await prisma.privacyNoticeText.deleteMany({
    where: { noticeId, language: { not: "en" } },
  });
}
