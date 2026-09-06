/**
 * Privacy notice (DPDP §5; NOT). Pure + testable: which languages are offered,
 * whether a language's three §5 items are complete, and the §5 readiness verdict
 * for the org's notice. No DB here.
 */

export type PrivacyNoticeStatus = "draft" | "published";

/** Offered notice languages — English + a sample of Eighth-Schedule languages. */
export const NOTICE_LANGUAGES: { code: string; label: string }[] = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी (Hindi)" },
  { code: "bn", label: "বাংলা (Bengali)" },
  { code: "ta", label: "தமிழ் (Tamil)" },
  { code: "te", label: "తెలుగు (Telugu)" },
  { code: "mr", label: "मराठी (Marathi)" },
  { code: "gu", label: "ગુજરાતી (Gujarati)" },
  { code: "kn", label: "ಕನ್ನಡ (Kannada)" },
];

export type NoticeTextLike = {
  language: string;
  purposesData: string;
  rights: string;
  grievance: string;
};

/** A language rendering is complete when all three §5 items are non-empty. */
export function noticeItemsComplete(t: NoticeTextLike): boolean {
  return !!t.purposesData.trim() && !!t.rights.trim() && !!t.grievance.trim();
}

/**
 * Which language rendering to show on the public notice page.
 * Prefers an explicit choice when available, else English, else the first code.
 */
export function resolveNoticeLanguage(
  available: string[],
  preferred?: string | null,
): string | null {
  if (available.length === 0) return null;
  if (preferred && available.includes(preferred)) return preferred;
  if (available.includes("en")) return "en";
  return available[0] ?? null;
}

/** Section headings shown with each language's answers (aligned with admin editor). */
export const NOTICE_SECTION_LABELS = {
  purposesData: "Personal data & purposes — Sec.5(1)",
  rights: "Rights & withdrawal of consent",
  grievance: "Grievance redressal & the Board",
} as const;

export type PrivacyNoticeReadiness = {
  /** §5 satisfied: published AND the English rendering carries all three items. */
  configured: boolean;
  published: boolean;
  /** Languages with all three items filled. */
  completeLanguages: string[];
  missing: string[];
};

/**
 * §5 readiness for the org's notice. English is the baseline language and must
 * be complete; additional languages are a bonus, not a gate.
 */
export function privacyNoticeReadiness(input: {
  status: PrivacyNoticeStatus | null;
  texts: NoticeTextLike[];
}): PrivacyNoticeReadiness {
  const completeLanguages = input.texts
    .filter(noticeItemsComplete)
    .map((t) => t.language);
  const published = input.status === "published";
  const englishComplete = completeLanguages.includes("en");

  const missing: string[] = [];
  if (!englishComplete)
    missing.push(
      "Complete the English notice (data & purposes, rights, grievance)",
    );
  if (!published) missing.push("Publish the notice (Sec.5)");

  return {
    configured: published && englishComplete,
    published,
    completeLanguages,
    missing,
  };
}
