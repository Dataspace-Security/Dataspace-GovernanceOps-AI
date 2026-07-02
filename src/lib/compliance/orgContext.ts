import { prisma } from "@/lib/prisma";
import { POLICY_TITLES, type PolicyType } from "@/content/policy-templates";

const ROLE_LABEL: Record<string, string> = {
  data_fiduciary: "Data Fiduciary",
  significant_data_fiduciary: "Significant Data Fiduciary",
  data_processor: "Data Processor",
  govt_entity: "Government Entity",
  exempt: "Exempt",
};

export type OrgAiContext = {
  company: string;
  role: string;
  readiness: number;
  topGaps: string[];
  policies: string[];
};

/** Grounding context for AI policy/copilot: org's latest assessment + policies. */
export async function getOrgAiContext(orgId: string): Promise<OrgAiContext> {
  const org = await prisma.organization.findUnique({
    where: { id: orgId },
    select: { name: true },
  });
  const assessment = await prisma.assessment.findFirst({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    include: {
      classification: { select: { role: true } },
      companyProfile: { select: { name: true } },
      items: {
        where: {
          applicable: true,
          status: { in: ["not_implemented", "partial"] },
        },
        select: { control: { select: { title: true, riskWeight: true } } },
      },
    },
  });

  const gapTitles = assessment
    ? [
        ...new Map(
          assessment.items
            .sort((a, b) => b.control.riskWeight - a.control.riskWeight)
            .map((i) => [i.control.title, i.control.title]),
        ).keys(),
      ].slice(0, 8)
    : [];

  const policies = await prisma.generatedPolicy.findMany({
    where: { orgId },
    select: { type: true },
  });

  return {
    company:
      assessment?.companyProfile.name ?? org?.name ?? "Your organisation",
    role: ROLE_LABEL[assessment?.classification?.role ?? "data_fiduciary"],
    readiness: assessment?.readinessScore ?? 0,
    topGaps: gapTitles,
    policies: policies.map(
      (p) => POLICY_TITLES[p.type as PolicyType] ?? p.type,
    ),
  };
}
