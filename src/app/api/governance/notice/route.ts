import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { NOTICE_LANGUAGES } from "@/lib/governance/privacy-notice";

/**
 * The org's itemised §5 privacy notice (NOT). Admin + org, audited. POST upserts
 * one language rendering; PATCH publishes/unpublishes and toggles the public
 * share link; DELETE removes a language rendering.
 */
async function requireAdminOrg() {
  const user = await requireUser();
  if (!user.orgId || !hasRole(user.role, "ADMIN")) return null;
  return user;
}

const LANG_CODES = NOTICE_LANGUAGES.map((l) => l.code) as [string, ...string[]];

const textSchema = z.object({
  language: z.enum(LANG_CODES),
  purposesData: z.string().max(5000),
  rights: z.string().max(5000),
  grievance: z.string().max(5000),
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

  const parsed = textSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const orgId = user.orgId!;
  const noticeId = await ensureNotice(orgId);
  const d = parsed.data;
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
  // Editing content marks the notice as a draft until re-published.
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
  return NextResponse.json({ ok: true });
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
    // Require a complete English rendering before publishing.
    const en = notice.texts.find((t) => t.language === "en");
    const complete =
      en &&
      !!en.purposesData.trim() &&
      !!en.rights.trim() &&
      !!en.grievance.trim();
    if (!complete) {
      return NextResponse.json(
        { error: "Complete the English notice before publishing" },
        { status: 422 },
      );
    }
    await prisma.privacyNotice.update({
      where: { id: notice.id },
      data: {
        status: "published",
        publishedAt: new Date(),
        // Bump the version on each (re)publish.
        version: notice.version + (notice.status === "published" ? 1 : 0),
      },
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
  // Org-scope: only delete a text belonging to this org's notice.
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
