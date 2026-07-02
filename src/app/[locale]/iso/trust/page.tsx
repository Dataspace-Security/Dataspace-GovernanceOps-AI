import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, PageHeader } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Globe } from "lucide-react";
import { getIsoWorkspace } from "@/lib/iso/queries";
import { isoTrustBadge } from "@/lib/iso/trust";
import { IsoTrustShareControl } from "./IsoTrustShareControl";

export const dynamic = "force-dynamic";

export default async function IsoTrustPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">Trust Center</h1>
        <p className="text-muted-foreground mt-2">
          ISO/IEC 27001 is not enabled for your organisation.
        </p>
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const [share, workspace, cert] = await Promise.all([
    prisma.isoTrustShare.findUnique({ where: { orgId } }),
    getIsoWorkspace(orgId),
    prisma.isoCertification.findUnique({
      where: { orgId },
      select: { stage: true },
    }),
  ]);
  const badge = isoTrustBadge({
    stage: cert?.stage,
    overallPct: workspace.readiness.overall,
  });

  return (
    <div className="mx-auto w-full max-w-[64rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>

      <PageHeader
        eyebrow="Public Trust Center"
        icon={<Globe className="h-4 w-4" />}
        title="ISO 27001 Trust Center"
        subtitle="Publish a branded, read-only page that shows your ISO 27001 certification status and readiness — without exposing any evidence or sensitive detail. Share the link with customers and prospects."
      />

      <div className="mt-6">
        <IsoTrustShareControl
          enabled={share?.enabled ?? false}
          token={share?.token ?? null}
          badgeLabel={badge.label}
          readiness={workspace.readiness.overall}
        />
      </div>
    </div>
  );
}
