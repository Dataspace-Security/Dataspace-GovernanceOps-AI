import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPlanFeature, upgradePlanFor } from "@/lib/billing";
import { Section, PageHeader } from "@/components/ui";
import { FeatureUpsell } from "@/components/FeatureUpsell";
import { EvidenceHub } from "./EvidenceHub";
import { FileCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function EvidenceHubPage() {
  const user = await requireUser();
  const entitled = user.orgId
    ? await hasPlanFeature(user.orgId, "governance")
    : false;

  if (!entitled || !user.orgId) {
    return (
      <FeatureUpsell
        isAdmin={user.role === "ADMIN" || user.role === "SUPER_ADMIN"}
        title="Evidence Hub"
        description="An auditor-facing repository of every piece of compliance evidence, grouped by control area."
        upgradeTo={upgradePlanFor("governance")}
      />
    );
  }

  const evidence = await prisma.evidence.findMany({
    where: { item: { assessment: { orgId: user.orgId } } },
    orderBy: { uploadedAt: "desc" },
    select: {
      id: true,
      kind: true,
      status: true,
      fileName: true,
      fileUrl: true,
      url: true,
      uploadedAt: true,
      item: {
        select: { control: { select: { title: true, category: true } } },
      },
    },
  });

  return (
    <Section>
      <PageHeader
        eyebrow="Evidence"
        icon={<FileCheck className="h-3.5 w-3.5" />}
        title="Evidence Hub"
        subtitle="Every piece of compliance evidence, grouped by control area — the auditor's home base."
      />
      <EvidenceHub
        items={evidence.map((e) => {
          // Connector/manual evidence is recorded as `connector://<provider>` —
          // a verification record, not a navigable artifact.
          const connectorSource = e.url?.startsWith("connector://")
            ? e.url.slice("connector://".length)
            : null;
          const isHttp = /^https?:\/\//i.test(e.url ?? "");
          // Files stream through the tenant-scoped route (fileUrl is a storage
          // key, not a URL). Link evidence opens only when it's a real URL.
          const href =
            e.kind === "file"
              ? `/api/compliance/evidence/${e.id}/file`
              : isHttp
                ? e.url
                : null;
          return {
            id: e.id,
            label: e.fileName ?? e.url ?? "Evidence",
            href,
            source: connectorSource,
            kind: e.kind,
            status: e.status,
            control: e.item.control.title,
            category: e.item.control.category,
            uploadedAt: e.uploadedAt.toISOString().slice(0, 10),
          };
        })}
      />
    </Section>
  );
}
