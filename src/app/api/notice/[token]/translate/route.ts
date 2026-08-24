import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { getPublishedNoticeByToken } from "@/lib/governance/privacy-notice-queries";
import {
  isNoticeLanguageCode,
  resolveNoticeForLanguage,
} from "@/lib/governance/notice-translate";

/**
 * Public on-demand notice translation. No login — scoped to a valid published
 * publicToken. Prefer a complete saved PrivacyNoticeText row; otherwise
 * translate from English (or the first complete language) via AI.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  const limit = rateLimit(`notice-translate:${clientIp(req)}`, 20, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many requests" },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfter) },
      },
    );
  }

  const url = new URL(req.url);
  const lang = url.searchParams.get("lang")?.trim() ?? "";
  const langOk = z.string().min(2).max(8).safeParse(lang);
  if (!langOk.success || !isNoticeLanguageCode(lang)) {
    return NextResponse.json({ error: "Invalid language" }, { status: 422 });
  }

  const notice = await getPublishedNoticeByToken(token);
  if (!notice || notice.texts.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const result = await resolveNoticeForLanguage({
    token: notice.publicToken,
    version: notice.version,
    texts: notice.texts,
    targetLang: lang,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }

  return NextResponse.json({
    language: lang,
    mode: result.mode,
    purposesData: result.text.purposesData,
    rights: result.text.rights,
    grievance: result.text.grievance,
    labels: result.text.labels,
  });
}
