import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, setRequestLocale } from "next-intl/server";
import { getCurrentUser } from "@/lib/session";
import { entitledFrameworks } from "@/lib/entitlements";
import { FRAMEWORK_PRODUCTS } from "@/lib/framework-catalog";
import { pageMetadata } from "@/lib/seo";
import { Eyebrow } from "@/components/ui";
import { PublicFrameworkLibrary } from "@/components/landing/site/library-page";
import { FrameworkCatalog } from "./FrameworkCatalog";
import "../../landing.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({
    locale,
    path: "/frameworks",
    title:
      "Compliance Framework Library — DPDP, SEBI CSCRF, ISO 27001 | Dataspace GovernanceOps AI",
    description:
      "One platform, a growing library of regulations: DPDP Act 2023, SEBI CSCRF and ISO/IEC 27001:2022 live today, with RBI, IRDAI, CERT-In, SOC 2 and GDPR on the roadmap — all on one shared control set.",
  });
}

/**
 * /frameworks has two audiences:
 * - visitors (not signed in) get the public framework library;
 * - signed-in members get their framework workspaces, as before.
 */
export default async function FrameworksPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getCurrentUser();

  if (!user) return <PublicFrameworkLibrary locale={locale} />;

  // A pure consultant has no own-org framework marketplace — send them to their
  // workspace, where they pick a framework per client (S43).
  if (user.role === "CONSULTANT") {
    redirect(`/${await getLocale()}/consultant`);
  }
  const entitled = user.orgId ? await entitledFrameworks(user.orgId) : [];
  const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";

  return (
    <div className="mx-auto w-full max-w-[80rem] px-5 py-8 sm:px-8 lg:px-10">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div className="max-w-3xl">
          <Eyebrow>Compliance frameworks</Eyebrow>
          <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Framework workspaces
          </h1>
          <p className="text-muted-foreground mt-2 text-sm leading-6 sm:text-base">
            Access your frameworks, monitor progress and take action towards a
            more compliant organisation.
          </p>
        </div>
        <div className="text-muted-foreground hidden w-36 pt-3 text-sm leading-5 lg:block">
          <p>Today for a</p>
          <p>safer tomorrow.</p>
          <span
            className="bg-primary mt-3 block h-0.5 w-10 rounded-full"
            aria-hidden
          />
        </div>
      </div>

      <FrameworkCatalog
        products={FRAMEWORK_PRODUCTS}
        entitled={entitled}
        canBuy={isAdmin}
      />
    </div>
  );
}
