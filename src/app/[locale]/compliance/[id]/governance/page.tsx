import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";

export const dynamic = "force-dynamic";

/**
 * Legacy assessment Governance URL — content now lives under the sidebar
 * Governance hub at /governance.
 */
export default async function AssessmentGovernanceRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const locale = await getLocale();
  redirect(
    `/${locale}/governance?assessmentId=${encodeURIComponent(id)}`,
  );
}
