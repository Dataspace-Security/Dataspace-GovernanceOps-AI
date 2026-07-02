import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Section } from "@/components/ui";
import { getConsentState } from "@/lib/consent";
import { AccountForm } from "./AccountForm";
import { DataRights } from "./DataRights";
import { ConsentManager } from "./ConsentManager";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const t = await getTranslations("Account");
  const sessionUser = await requireUser();
  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    include: { org: true },
  });
  const consents = await getConsentState(sessionUser.id);

  if (!user) {
    return (
      <Section>
        <p>Account not found.</p>
      </Section>
    );
  }

  return (
    <Section>
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-2 text-3xl font-bold">{t("title")}</h1>
        <p className="text-muted-foreground mb-8">{t("subtitle")}</p>
        <AccountForm
          user={{
            name: user.name,
            email: user.email,
            role: user.role,
            orgName: user.org?.name ?? null,
            emailVerified: Boolean(user.emailVerified),
            consentAt: user.consentAt?.toISOString() ?? null,
            createdAt: user.createdAt.toISOString(),
            hasPassword: Boolean(user.passwordHash),
          }}
        />
        <div className="mt-6">
          <ConsentManager initial={consents} />
        </div>
        <div className="mt-6">
          <DataRights />
        </div>
      </div>
    </Section>
  );
}
