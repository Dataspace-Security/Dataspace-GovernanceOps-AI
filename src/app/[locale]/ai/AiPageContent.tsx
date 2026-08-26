import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { aiEnabled } from "@/lib/ai";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { Section, Button } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { POLICY_TITLES, type PolicyType } from "@/content/policy-templates";
import {
  SEBI_POLICY_TITLES,
  type SebiPolicyType,
} from "@/content/sebi-policy-templates";
import { AiWorkspace, type FrameworkConfig } from "./AiWorkspace";

/**
 * One AI Advisor surface, dedicated to a single framework. The DPDP advisor
 * lives at /ai and the SEBI CSCRF advisor at /sebi/ai, so the active framework
 * is path-derived (matching the rest of the app) and each copilot/document
 * generator is grounded *only* in its own framework's data — no in-page
 * cross-framework toggle.
 */
export async function AiPageContent({
  framework,
}: {
  framework: "dpdp" | "sebi_cscrf";
}) {
  const sebi = framework === "sebi_cscrf";
  const user = await requireUser();
  const t = await getTranslations();
  const aiFeature = user.orgId ? await hasPlanFeature(user.orgId, "ai") : false;

  if (!aiFeature || !user.orgId) {
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title={t("Nav.ai")}
        description={t("Stubs.ai")}
        upgradeTo={upgradePlanFor("ai")}
      />
    );
  }

  // The SEBI advisor is gated by the SEBI CSCRF framework entitlement, mirroring
  // every other /sebi/* surface.
  if (sebi && !(await hasFrameworkEntitlement(user.orgId, "sebi_cscrf"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          SEBI CSCRF AI Advisor
        </h1>
        <p className="text-muted-foreground mt-2 max-w-2xl">
          A cyber-resilience copilot and document generator grounded in your
          SEBI CSCRF posture. Add the SEBI CSCRF framework to your plan to
          begin.
        </p>
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const [copilotEntitled, policies] = await Promise.all([
    hasPlanFeature(user.orgId, "dpoCopilot"),
    prisma.generatedPolicy.findMany({
      where: { orgId: user.orgId },
      orderBy: { createdAt: "desc" },
      select: { id: true, type: true, createdAt: true },
    }),
  ]);

  // Restrict the document generator + saved-document list to this framework's
  // own document types, so a SEBI advisor never surfaces DPDP policies (and vice
  // versa).
  const policyTitleMap: Record<string, string> = sebi
    ? SEBI_POLICY_TITLES
    : POLICY_TITLES;
  const policyTypeKeys = Object.keys(policyTitleMap);

  const config: FrameworkConfig = sebi
    ? {
        key: "sebi_cscrf",
        label: "SEBI CSCRF",
        policyTypes: (Object.keys(SEBI_POLICY_TITLES) as SebiPolicyType[]).map(
          (k) => ({ key: k, title: SEBI_POLICY_TITLES[k] }),
        ),
        // SEBI copilot ships with the framework entitlement (already checked).
        copilotEntitled: true,
        copilotUpgradeTo: "",
        copilotBlurb:
          "A grounded assistant that answers SEBI CSCRF questions in your org's context.",
        suggestions: [
          "What are our top SEBI CSCRF gaps?",
          "How do we improve our Cyber Capability Index?",
          "What must we report to CERT-In after an incident?",
        ],
      }
    : {
        key: "dpdp",
        label: "DPDP",
        policyTypes: (Object.keys(POLICY_TITLES) as PolicyType[]).map((k) => ({
          key: k,
          title: POLICY_TITLES[k],
        })),
        copilotEntitled,
        copilotUpgradeTo: upgradePlanFor("dpoCopilot"),
        copilotBlurb:
          "A grounded assistant that answers DPDP questions in your org's context.",
        suggestions: [
          "What are our top DPDP priorities?",
          "Do we need a Data Protection Officer?",
          "Summarise our open compliance gaps",
        ],
      };

  const firstName = user.name?.split(" ")[0];

  return (
    <Section>
      <div className="bg-primary/10 text-primary mb-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold">
        ✨ {sebi ? "SEBI CSCRF AI Advisor" : "DPDP AI Advisor"}
      </div>
      <h1 className="text-3xl font-extrabold tracking-tight">
        Hello{firstName ? `, ${firstName}` : ""} 👋
      </h1>
      <p className="text-muted-foreground mt-2">
        {sebi
          ? "Generate SEBI CSCRF documents and ask the cyber copilot — grounded only in your SEBI CSCRF posture."
          : "Generate DPDP policies and ask the DPO copilot — grounded only in your DPDP compliance context."}{" "}
        Press{" "}
        <kbd className="border-border rounded border px-1 text-xs">⌘K</kbd> for
        quick actions.
      </p>
      {sebi && (
        <p className="mt-3 text-sm">
          <Link href="/sebi/policies" className="text-primary font-semibold">
            Manage every CSCRF policy in the Policy Library →
          </Link>
        </p>
      )}
      <AiWorkspace
        aiLive={aiEnabled}
        framework={config}
        initialPolicies={policies
          .filter((p) => policyTypeKeys.includes(p.type))
          .map((p) => ({
            id: p.id,
            type: p.type,
            title: policyTitleMap[p.type] ?? p.type,
            createdAt: p.createdAt.toISOString().slice(0, 10),
          }))}
      />
    </Section>
  );
}
