import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { ListChecks } from "lucide-react";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { Section, PageHeader } from "@/components/ui";
import { ActionCenterView } from "../../action-center/ActionCenterView";

export const dynamic = "force-dynamic";

/**
 * SEBI CSCRF remediation tasks — the RemediationTasks spawned by accepting the
 * SEBI assessment's action plan. Rendered IN PLACE under /sebi (same pattern
 * as /sebi/assessment) so the workspace keeps the SEBI sidebar; the core
 * Action Center deliberately scopes to DPDP and would hide these.
 */
export default async function SebiTasksPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { orgId } = await requireOrg();
  const locale = await getLocale();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    redirect(`/${locale}/sebi`);
  }

  const sp = await searchParams;
  const view = (["active", "closed", "all"] as const).includes(
    sp.view as "active" | "closed" | "all",
  )
    ? (sp.view as "active" | "closed" | "all")
    : "active";

  return (
    <Section>
      <PageHeader
        eyebrow="Tasks"
        icon={<ListChecks className="h-3.5 w-3.5" />}
        title="Remediation Tasks"
        subtitle="Tasks created from your SEBI CSCRF action plan — track each gap from accepted to done."
      />

      <ActionCenterView
        orgId={orgId}
        framework="sebi_cscrf"
        view={view}
        basePath="/sebi/tasks"
        assessmentHref="/sebi/assessment"
        scope="assessment"
      />
    </Section>
  );
}
