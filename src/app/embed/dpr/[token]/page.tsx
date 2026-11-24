import { notFound } from "next/navigation";
import { Section } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { DprForm } from "../../../[locale]/dpr/[token]/DprForm";

export const dynamic = "force-dynamic";

/**
 * Public, unauthenticated Data Principal Request intake page optimised for
 * iframe embedding. Authorization remains token-scoped and uses the same
 * enabled share record as the full-page intake.
 */
export default async function EmbedDprPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const share = await prisma.dsrShare.findUnique({ where: { token } });
  if (!share || !share.enabled) notFound();

  const org = await prisma.organization.findUnique({
    where: { id: share.orgId },
    select: { name: true },
  });

  return (
    <Section className="!p-4">
      <div className="mx-auto max-w-xl">
        <h1 className="text-xl font-extrabold tracking-tight">
          {org?.name ?? "Organisation"} · Data Principal Request
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Exercise your rights under the DPDP Act, 2023.
        </p>
        <DprForm token={token} embed />
      </div>
    </Section>
  );
}
