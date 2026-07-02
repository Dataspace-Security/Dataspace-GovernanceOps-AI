import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, PageHeader } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Target } from "lucide-react";
import { IsoScopeForm } from "./IsoScopeForm";
import { IsoScopeStatementPanel } from "./IsoScopeStatementPanel";

export const dynamic = "force-dynamic";

export default async function IsoScopePage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">ISMS Scope</h1>
        <p className="text-muted-foreground mt-2">
          ISO/IEC 27001 is not enabled for your organisation.
        </p>
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const [profile, stmt] = await Promise.all([
    prisma.isoProfile.findUnique({ where: { orgId } }),
    prisma.isoScopeStatement.findUnique({ where: { orgId } }),
  ]);
  const context = (profile?.context ?? {}) as {
    interestedParties?: string;
    boundaries?: string;
    exclusions?: string;
  };
  const statement = stmt
    ? {
        content: stmt.content,
        status: stmt.status,
        source: stmt.source,
        approvedByName: stmt.approvedByName,
        approvedAt: stmt.approvedAt
          ? stmt.approvedAt.toISOString().slice(0, 10)
          : null,
      }
    : null;

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>
      <PageHeader
        eyebrow="Clause 4.3 — Scope of the ISMS"
        icon={<Target className="h-4 w-4" />}
        title="ISMS Scope"
        subtitle="Define the boundaries and applicability of your Information Security Management System (clause 4.3) — the scope statement an auditor reviews first."
      />
      <IsoScopeForm
        initial={{
          scope: profile?.scope ?? "",
          interestedParties: context.interestedParties ?? "",
          boundaries: context.boundaries ?? "",
          exclusions: context.exclusions ?? "",
          riskMethod: profile?.riskMethod ?? "",
        }}
      />

      <IsoScopeStatementPanel statement={statement} />
    </div>
  );
}
