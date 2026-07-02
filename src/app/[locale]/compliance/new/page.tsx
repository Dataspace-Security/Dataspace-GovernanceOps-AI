import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { aiEnabled } from "@/lib/ai";
import { hasPlanFeature } from "@/lib/billing";
import { Section } from "@/components/ui";
import { NewAssessmentWizard } from "./NewAssessmentWizard";

export const dynamic = "force-dynamic";

export default async function NewAssessmentPage() {
  const user = await requireUser();
  const aiEntitled =
    aiEnabled && user.orgId ? await hasPlanFeature(user.orgId, "ai") : false;
  // Multi-framework (crosswalk) scoring is a Professional+ capability.
  const multiFrameworkEntitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;
  const catalogRows = await prisma.catalog.findMany({
    select: { key: true, items: true },
  });
  const catalogs: Record<string, string[]> = {};
  for (const c of catalogRows) catalogs[c.key] = c.items;

  const frameworks = await prisma.framework.findMany({
    where: { isActive: true },
    select: { key: true, name: true },
    orderBy: { key: "asc" },
  });

  return (
    <Section>
      <h1 className="text-3xl font-extrabold tracking-tight">New assessment</h1>
      <p className="text-muted-foreground mt-2">
        Tell us about your organisation. The rule engine selects the controls
        that apply and builds your checklist — no AI required.
      </p>
      <NewAssessmentWizard
        catalogs={catalogs}
        frameworks={frameworks}
        aiEntitled={aiEntitled}
        multiFrameworkEntitled={multiFrameworkEntitled}
      />
    </Section>
  );
}
