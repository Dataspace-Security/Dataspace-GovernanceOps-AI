import { getTranslations } from "next-intl/server";
import { ListChecks } from "lucide-react";
import { requireOrg } from "@/lib/compliance/tenant";
import { normalizeFramework } from "@/lib/frameworks";
import { Section, PageHeader } from "@/components/ui";
import { ActionCenterView } from "./ActionCenterView";

export const dynamic = "force-dynamic";

export default async function ActionCenterPage({
  searchParams,
}: {
  searchParams: Promise<{ framework?: string; view?: string }>;
}) {
  const { orgId } = await requireOrg();
  const t = await getTranslations("Workspace");
  const sp = await searchParams;
  // Core workspace defaults to DPDP so SEBI (standalone) gaps don't leak in.
  const framework = sp.framework ? normalizeFramework(sp.framework) : "dpdp";
  const view = (["active", "closed", "all"] as const).includes(
    sp.view as "active" | "closed" | "all",
  )
    ? (sp.view as "active" | "closed" | "all")
    : "active";

  return (
    <Section>
      <PageHeader
        eyebrow="Priorities"
        icon={<ListChecks className="h-3.5 w-3.5" />}
        title="Action Center"
        subtitle={t("actionCenterSubtitle")}
      />

      <ActionCenterView
        orgId={orgId}
        framework={framework}
        view={view}
        basePath="/action-center"
        frameworkParam={sp.framework}
      />
    </Section>
  );
}
