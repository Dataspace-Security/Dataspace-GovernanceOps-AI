import { notFound } from "next/navigation";
import { Section } from "@/components/ui";
import { NoticeEmbed } from "./NoticeEmbed";
import { getPublishedNoticeByToken } from "@/lib/governance/privacy-notice-queries";

export const dynamic = "force-dynamic";

/**
 * Public, unauthenticated §5 privacy-notice page optimised for iframe embedding.
 * Narrow layout, compact spacing.
 */
export default async function EmbedNoticePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const notice = await getPublishedNoticeByToken(token);
  if (!notice || notice.texts.length === 0) notFound();

  return (
    <Section className="!p-4">
      <NoticeEmbed
        texts={notice.texts}
        publicToken={notice.publicToken}
        orgName={notice.orgName}
        version={notice.version}
      />
    </Section>
  );
}
