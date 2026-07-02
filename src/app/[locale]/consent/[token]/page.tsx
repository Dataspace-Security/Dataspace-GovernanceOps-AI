import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Section } from "@/components/ui";
import { ShieldCheck } from "lucide-react";
import { ConsentForm } from "./ConsentForm";

export const dynamic = "force-dynamic";

/** Public, unauthenticated consent grant/withdrawal page. */
export default async function PublicConsentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const share = await prisma.consentShare.findUnique({ where: { token } });
  if (!share || !share.enabled) notFound();

  const [org, purposes] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: share.orgId },
      select: { name: true },
    }),
    prisma.consentPurposeDef.findMany({
      where: { orgId: share.orgId, active: true },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        description: true,
        required: true,
        noticeBody: true,
        noticeVersion: true,
      },
    }),
  ]);

  return (
    <Section>
      <div className="mx-auto max-w-xl">
        <div className="flex items-center gap-3">
          <span className="bg-primary text-primary-foreground grid h-10 w-10 place-items-center rounded-xl">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              {org?.name ?? "Organisation"} · Consent preferences
            </h1>
            <p className="text-muted-foreground text-sm">
              Grant or withdraw consent at any time under the DPDP Act, 2023.
            </p>
          </div>
        </div>
        <ConsentForm token={token} purposes={purposes} />
      </div>
    </Section>
  );
}
