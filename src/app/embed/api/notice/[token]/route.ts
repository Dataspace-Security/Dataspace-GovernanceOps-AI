import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { getPublishedNoticeByToken } from "@/lib/governance/privacy-notice-queries";
import {
  isNoticeLanguageCode,
  resolveNoticeForLanguage,
} from "@/lib/governance/notice-translate";
import { addCors, corsPreflight } from "@/lib/cors";

/**
 * CORS-enabled public notice fetch.
 * Returns the full notice text for a given language, ready for client rendering.
 */
export async function OPTIONS(req: Request) {
  return corsPreflight(req.headers.get("origin") ?? "");
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const origin = req.headers.get("origin") ?? "";

  const { token } = await params;
  const limit = rateLimit(`embed-notice:${clientIp(req)}`, 30, 60_000);
  if (!limit.ok) {
    return addCors(
      NextResponse.json({ error: "Too many requests" }, { status: 429 }),
      origin,
    );
  }

  const notice = await getPublishedNoticeByToken(token);
  if (!notice || notice.texts.length === 0) {
    return addCors(
      NextResponse.json({ error: "Not found" }, { status: 404 }),
      origin,
    );
  }

  const url = new URL(req.url);
  const lang = url.searchParams.get("lang")?.trim() ?? "en";
  const langOk = z.string().min(2).max(8).safeParse(lang);
  if (!langOk.success || !isNoticeLanguageCode(lang)) {
    return addCors(
      NextResponse.json({ error: "Invalid language" }, { status: 422 }),
      origin,
    );
  }

  const result = await resolveNoticeForLanguage({
    token: notice.publicToken,
    version: notice.version,
    texts: notice.texts,
    targetLang: lang,
  });

  if (!result.ok) {
    return addCors(
      NextResponse.json({ error: result.error }, { status: result.status }),
      origin,
    );
  }

  return addCors(
    NextResponse.json({
      orgName: notice.orgName,
      version: notice.version,
      language: lang,
      mode: result.mode,
      purposesData: result.text.purposesData,
      rights: result.text.rights,
      grievance: result.text.grievance,
    }),
    origin,
  );
}
