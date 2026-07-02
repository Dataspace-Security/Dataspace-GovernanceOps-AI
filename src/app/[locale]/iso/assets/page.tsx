import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button, StatusChip, PageHeader } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Boxes } from "lucide-react";
import { assetsRollup } from "@/lib/iso/assets";
import { IsoAssetConsole } from "./IsoAssetConsole";

export const dynamic = "force-dynamic";

const arcFor = (p: number) =>
  p >= 80 ? "var(--success)" : p >= 50 ? "var(--warning)" : "var(--danger)";

export default async function IsoAssetsPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Asset inventory
        </h1>
        <p className="text-muted-foreground mt-2">
          ISO/IEC 27001 is not enabled for your organisation.
        </p>
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const rows = await prisma.isoAsset.findMany({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      assetType: true,
      description: true,
      ownerRole: true,
      classification: true,
      location: true,
      controlCodes: true,
      status: true,
    },
  });
  const rollup = assetsRollup(rows);

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>

      <PageHeader
        eyebrow="Annex A 5.9 / 5.12 — Asset inventory"
        icon={<Boxes className="h-4 w-4" />}
        title="Asset inventory"
        subtitle="Maintain an inventory of information and associated assets (Annex A 5.9), each with an owner and a classification (5.12). The asset register is the foundation of the risk assessment — risks and controls are assessed against the assets they protect."
      />

      <StatRibbon
        className="mb-4"
        lead={
          <>
            <GaugeRing
              pct={rollup.ownedPct}
              size={76}
              thickness={0.13}
              arc={arcFor(rollup.ownedPct)}
            >
              <span className="text-base font-bold tabular-nums">
                {rollup.ownedPct}%
              </span>
            </GaugeRing>
            <div>
              <p className="text-sm font-semibold">Assets owned</p>
              <p className="text-muted-foreground text-xs">
                with an assigned owner
              </p>
              <div className="mt-1.5">
                {!rollup.hasInventory ? (
                  <StatusChip tone="risk">No assets recorded</StatusChip>
                ) : rollup.unowned > 0 ? (
                  <StatusChip tone="bad">
                    {rollup.unowned} without an owner
                  </StatusChip>
                ) : (
                  <StatusChip tone="ok">Every asset owned</StatusChip>
                )}
              </div>
            </div>
          </>
        }
        cells={[
          { label: "Assets", value: rollup.total },
          { label: "Active", value: rollup.active },
          { label: "Sensitive", value: rollup.sensitive },
          { label: "Owned", value: `${rollup.owned}/${rollup.active}` },
        ]}
      />

      <div className="mt-6">
        <IsoAssetConsole assets={rows} />
      </div>
    </div>
  );
}
