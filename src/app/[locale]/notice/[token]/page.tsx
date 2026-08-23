import { notFound } from "next/navigation";
import { Section } from "@/components/ui";
import { FileText } from "lucide-react";
import { getPublishedNoticeByToken } from "@/lib/governance/privacy-notice-queries";
import { NoticeViewer } from "./NoticeViewer";

export const dynamic = "force-dynamic";

/** Public, unauthenticated §5 privacy-notice page (the currently-published version). */
export default async function PublicNoticePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string; locale: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const { token, locale } = await params;
  const { lang } = await searchParams;
  const notice = await getPublishedNoticeByToken(token);
  if (!notice || notice.texts.length === 0) notFound();

  return (
    <Section>
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center gap-3">
          <span className="bg-primary text-primary-foreground grid h-10 w-10 place-items-center rounded-xl">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              {notice.orgName} · Privacy notice
            </h1>
            <p className="text-muted-foreground text-sm">
              Notice to data principals under §5 of the DPDP Act, 2023 · v
              {notice.version}
            </p>
          </div>
        </div>
        <NoticeViewer
          texts={notice.texts}
          publicToken={notice.publicToken}
          initialLang={lang ?? null}
          pageLocale={locale}
        />
      </div>
    </Section>
  );
}
