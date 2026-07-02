import { Link } from "@/i18n/navigation";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { aiEnabled } from "@/lib/ai";
import { Library } from "lucide-react";
import { Section, Button, PageHeader } from "@/components/ui";
import { getPolicyRegister } from "@/lib/sebi/policy-register";
import { PolicyRegister } from "./PolicyRegister";

export const dynamic = "force-dynamic";

export default async function SebiPoliciesPage() {
  const { orgId } = await requireOrg();

  if (!(await hasFrameworkEntitlement(orgId, "sebi_cscrf"))) {
    return (
      <Section>
        <PageHeader
          eyebrow="Policy library"
          icon={<Library className="h-3.5 w-3.5" />}
          title="CSCRF Policy Library"
          subtitle="Every policy and plan the CSCRF expects a Regulated Entity to maintain, in one place — generate each with AI tailored to your organisation, or upload your own. Add the SEBI CSCRF framework to your plan to begin."
        />
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const profile = await prisma.sebiProfile.findUnique({ where: { orgId } });
  if (!profile) {
    return (
      <Section>
        <PageHeader
          eyebrow="Policy library"
          icon={<Library className="h-3.5 w-3.5" />}
          title="CSCRF Policy Library"
          subtitle="First declare your Regulated-Entity type and CSCRF category so the AI can tailor each policy to your organisation's structure."
        />
        <Link href="/sebi/profile" className="mt-4 inline-block">
          <Button>Complete RE profile</Button>
        </Link>
      </Section>
    );
  }

  const register = await getPolicyRegister(orgId);

  return (
    <Section>
      <div className="bg-primary/10 text-primary mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold">
        SEBI CSCRF
      </div>
      <PageHeader
        eyebrow="Policy library"
        icon={<Library className="h-3.5 w-3.5" />}
        title="CSCRF Policy Library"
        subtitle="The policies and plans the CSCRF expects you to maintain, grouped by function. Generate any document with AI — tailored to your RE type, category and systems — or upload your own. Each cites the CSCRF standard(s) that mandate it."
      />
      <PolicyRegister initial={register} aiLive={aiEnabled} />
    </Section>
  );
}
