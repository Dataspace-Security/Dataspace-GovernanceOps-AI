import { notFound, redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { hasPlanFeature } from "@/lib/billing";
import { getDataStoreDetail } from "@/lib/governance/data-store-queries";
import { Section } from "@/components/ui";
import { DataStoreDetailView } from "./DataStoreDetailView";

export const dynamic = "force-dynamic";

export default async function DataStoreDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;
  if (!entitled || !user.orgId) redirect(`/${await getLocale()}/dashboard`);

  const detail = await getDataStoreDetail(user.orgId, id);
  if (!detail) notFound();

  return (
    <Section>
      <DataStoreDetailView detail={detail} />
    </Section>
  );
}
