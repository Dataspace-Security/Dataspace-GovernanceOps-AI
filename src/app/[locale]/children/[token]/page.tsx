import { notFound } from "next/navigation";
import { Section } from "@/components/ui";
import { Baby } from "lucide-react";
import { getOrgByChildrenToken } from "@/lib/governance/children-queries";
import { AgeGate } from "./AgeGate";

export const dynamic = "force-dynamic";

/** Public, unauthenticated age-gate → guardian verifiable-consent flow (§9). */
export default async function PublicChildrenPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const org = await getOrgByChildrenToken(token);
  if (!org) notFound();

  return (
    <Section>
      <div className="mx-auto max-w-xl">
        <div className="flex items-center gap-3">
          <span className="bg-primary text-primary-foreground grid h-10 w-10 place-items-center rounded-xl">
            <Baby className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              {org.orgName} · Age check
            </h1>
            <p className="text-muted-foreground text-sm">
              Under the DPDP Act, 2023, a parent or guardian must consent before
              we process a child&apos;s personal data.
            </p>
          </div>
        </div>
        <AgeGate token={token} />
      </div>
    </Section>
  );
}
