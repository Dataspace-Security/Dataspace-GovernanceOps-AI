import { prisma } from "@/lib/prisma";
import {
  noticeItemsComplete,
  privacyNoticeReadiness,
  type PrivacyNoticeReadiness,
  type PrivacyNoticeStatus,
} from "./privacy-notice";
import { decodeNoticeTextRow } from "./notice-field-codec";

export type NoticeTextRow = {
  language: string;
  purposesData: string;
  rights: string;
  grievance: string;
  /** Translated section headings when stored with auto-translations. */
  labels?: {
    purposesData: string;
    rights: string;
    grievance: string;
  } | null;
};

export type PrivacyNoticeRow = {
  version: number;
  status: PrivacyNoticeStatus;
  publishedAt: string | null;
  publicToken: string | null;
  publicEnabled: boolean;
  texts: NoticeTextRow[];
};

const mapTexts = (
  texts: {
    language: string;
    purposesData: string;
    rights: string;
    grievance: string;
  }[],
): NoticeTextRow[] =>
  texts.map((t) => {
    const decoded = decodeNoticeTextRow(t);
    return {
      language: decoded.language,
      purposesData: decoded.purposesData,
      rights: decoded.rights,
      grievance: decoded.grievance,
      labels: decoded.labels,
    };
  });

export async function getPrivacyNotice(
  orgId: string,
): Promise<PrivacyNoticeRow | null> {
  const n = await prisma.privacyNotice.findUnique({
    where: { orgId },
    include: { texts: { orderBy: { language: "asc" } } },
  });
  if (!n) return null;
  return {
    version: n.version,
    status: n.status,
    publishedAt: n.publishedAt
      ? n.publishedAt.toISOString().slice(0, 10)
      : null,
    publicToken: n.publicToken,
    publicEnabled: n.publicEnabled,
    texts: mapTexts(n.texts),
  };
}

export async function getPrivacyNoticeSummary(orgId: string): Promise<{
  notice: PrivacyNoticeRow | null;
  readiness: PrivacyNoticeReadiness;
}> {
  const notice = await getPrivacyNotice(orgId);
  const readiness = privacyNoticeReadiness({
    status: notice?.status ?? null,
    texts: notice?.texts ?? [],
  });
  return { notice, readiness };
}

/** Public read: resolve a published notice by its share token (enabled only). */
export async function getPublishedNoticeByToken(token: string): Promise<{
  orgName: string;
  version: number;
  publicToken: string;
  texts: NoticeTextRow[];
} | null> {
  const n = await prisma.privacyNotice.findUnique({
    where: { publicToken: token },
    include: { texts: { orderBy: { language: "asc" } } },
  });
  if (!n || !n.publicEnabled || n.status !== "published" || !n.publicToken)
    return null;
  const org = await prisma.organization.findUnique({
    where: { id: n.orgId },
    select: { name: true },
  });
  return {
    orgName: org?.name ?? "the organisation",
    version: n.version,
    publicToken: n.publicToken,
    // Complete saved language rows (explicit translations / English source).
    texts: mapTexts(n.texts).filter(noticeItemsComplete),
  };
}
