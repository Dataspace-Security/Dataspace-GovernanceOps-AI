import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Section } from "@/components/ui";
import { ShieldCheck } from "lucide-react";
import { DprForm } from "./DprForm";

export const dynamic = "force-dynamic";

/** Public, unauthenticated Data Principal Request intake form. */
export default async function DprIntakePage({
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
    <Section>
      <div className="mx-auto max-w-xl">
        <div className="flex items-center gap-3">
          <span className="bg-primary text-primary-foreground grid h-10 w-10 place-items-center rounded-xl">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              {org?.name ?? "Organisation"} · Data Principal Request
            </h1>
            <p className="text-muted-foreground text-sm">
              Exercise your rights under the DPDP Act, 2023.
            </p>
          </div>
        </div>
        <DprForm token={token} />
      </div>
    </Section>
  );
}
