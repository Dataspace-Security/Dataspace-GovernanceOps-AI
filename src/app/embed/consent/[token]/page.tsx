"use client";

import { notFound } from "next/navigation";
import { Section } from "@/components/ui";
import { ShieldCheck } from "lucide-react";
import { ConsentEmbed } from "./ConsentEmbed";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Public, unauthenticated consent page optimised for iframe embedding.
 * Narrow layout, compact spacing — designed to sit inside a client's page.
 */
export default async function EmbedConsentPage({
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
    <Section className="!p-4">
      <ConsentEmbed
        token={token}
        purposes={purposes}
        orgName={org?.name ?? "Organisation"}
      />
    </Section>
  );
}
