import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import {
  clearNoticeTranslations,
  persistNoticeTranslations,
} from "@/lib/governance/notice-persist-translations";
import { hasPlanFeature } from "@/lib/billing";

/**
 * The org's itemised §5 privacy notice (NOT). Admin + org, audited. POST upserts
 * English source; PATCH publishes (and stores AI translations) / unpublishes /
 * toggles the public share link; DELETE removes a language rendering.
 */

async function requireAdminOrg() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) return null;
  return user;
}

const saveSchema = z.object({
  language: z.literal("en"),
  purposesData: z.string().max(50000),
  rights: z.string().max(50000),
  grievance: z.string().max(50000),
  targetLanguages: z.array(z.string()).optional(),
});

/** Ensure the org's single PrivacyNotice row exists; return its id. */
async function ensureNotice(orgId: string): Promise<string> {
  const existing = await prisma.privacyNotice.findUnique({
    where: { orgId },
    select: { id: true },
  });
  if (existing) return existing.id;
  const created = await prisma.privacyNotice.create({
    data: { orgId },
    select: { id: true },
  });
  return created.id;
}

export async function POST(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = saveSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const orgId = user.orgId!;
  const noticeId = await ensureNotice(orgId);
  const d = parsed.data;

  // Save English source.
  await prisma.privacyNoticeText.upsert({
    where: { noticeId_language: { noticeId, language: d.language } },
    create: {
      noticeId,
      language: d.language,
      purposesData: d.purposesData,
      rights: d.rights,
      grievance: d.grievance,
    },
    update: {
      purposesData: d.purposesData,
      rights: d.rights,
      grievance: d.grievance,
    },
  });
  // English source changed → drop stale translations until the next publish.
  await clearNoticeTranslations(noticeId);

  // Drop stale translations (English source changed).
  await clearNoticeTranslations(noticeId);

  // Generate fresh translations for the selected languages.
  const targetLangs = d.targetLanguages;
  let translateResult: {
    translated: string[];
    failed: { language: string; error: string }[];
  } = {
    translated: [],
    failed: [],
  };
  if (Array.isArray(targetLangs) && targetLangs.length > 0) {
    const en = {
      language: "en" as const,
      purposesData: d.purposesData,
      rights: d.rights,
      grievance: d.grievance,
    };
    const persist = await persistNoticeTranslations({
      noticeId,
      english: en,
      targetLanguages: targetLangs,
    });
    if (persist.ok) {
      translateResult = {
        translated: persist.translated,
        failed: persist.failed,
      };
    } else {
      translateResult = {
        translated: [],
        failed: targetLangs.map((lang) => ({
          language: lang,
          error: persist.error,
        })),
      };
    }
  }

  await prisma.privacyNotice.update({
    where: { id: noticeId },
    data: { status: "draft" },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "privacy-notice.save",
      target: `${noticeId}:${d.language}`,
    },
  });
  return NextResponse.json({ ok: true, ...translateResult });
}

const patchSchema = z.object({
  action: z.enum(["publish", "unpublish", "share", "unshare"]),
});

export async function PATCH(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const orgId = user.orgId!;
  const notice = await prisma.privacyNotice.findUnique({
    where: { orgId },
    include: { texts: true },
  });
  if (!notice) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const action = parsed.data.action;
  if (action === "publish") {
    const en = notice.texts.find((t) => t.language === "en");
    const complete =
      en &&
      !!en.purposesData.trim() &&
      !!en.rights.trim() &&
      !!en.grievance.trim();
    if (!complete || !en) {
      return NextResponse.json(
        { error: "Complete the English notice before publishing" },
        { status: 422 },
      );
    }

    // SEC-08: published notices must carry all nine translations.
    const offeredCodes = new Set(
      (await import("@/lib/governance/privacy-notice"))
        .NOTICE_LANGUAGES.map((l) => l.code),
    );
    const storedCount = notice.texts.filter((t) =>
      offeredCodes.has(t.language),
    ).length;
    if (storedCount < 9) {
      return NextResponse.json(
        {
          error: `Published notices require all 9 translations (${storedCount}/9 present). Generate translations before publishing.`,
        },
        { status: 422 },
      );
    }

    // Generate & store all language translations once at publish time.
    const persist = await persistNoticeTranslations({
      noticeId: notice.id,
      english: {
        language: "en",
        purposesData: en.purposesData,
        rights: en.rights,
        grievance: en.grievance,
      },
    });
    if (!persist.ok) {
      return NextResponse.json({ error: persist.error }, { status: 503 });
    }

    await prisma.privacyNotice.update({
      where: { id: notice.id },
      data: {
        status: "published",
        publishedAt: new Date(),
        version: notice.version + (notice.status === "published" ? 1 : 0),
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: "privacy-notice.publish",
        target: notice.id,
      },
    });

    return NextResponse.json({
      ok: true,
      translated: persist.translated,
      failed: persist.failed,
    });
  } else if (action === "unpublish") {
    await prisma.privacyNotice.update({
      where: { id: notice.id },
      data: { status: "draft" },
    });
  } else if (action === "share") {
    await prisma.privacyNotice.update({
      where: { id: notice.id },
      data: {
        publicEnabled: true,
        publicToken: notice.publicToken ?? randomUUID().replace(/-/g, ""),
      },
    });
  } else if (action === "unshare") {
    await prisma.privacyNotice.update({
      where: { id: notice.id },
      data: { publicEnabled: false },
    });
  }
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: `privacy-notice.${action}`,
      target: notice.id,
    },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const language = new URL(req.url).searchParams.get("language");
  if (!language) {
    return NextResponse.json({ error: "Missing language" }, { status: 400 });
  }
  if (language === "en") {
    return NextResponse.json(
      { error: "Cannot delete the English source notice" },
      { status: 400 },
    );
  }
  const text = await prisma.privacyNoticeText.findFirst({
    where: { language, notice: { orgId: user.orgId! } },
    select: { id: true, noticeId: true },
  });
  if (!text) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.privacyNoticeText.delete({ where: { id: text.id } });
  await prisma.privacyNotice.update({
    where: { id: text.noticeId },
    data: { status: "draft" },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "privacy-notice.delete-language",
      target: `${text.noticeId}:${language}`,
    },
  });
  return NextResponse.json({ ok: true });
}
