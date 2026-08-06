import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasRole } from "@/lib/utils";
import { normalizeFramework } from "@/lib/frameworks";
import { getControlsBoard } from "@/lib/program/queries";
import { reconcileAssessmentScope } from "@/lib/compliance/engine";
import { Card, Section, Button, PageHeader } from "@/components/ui";
import { ClipboardCheck } from "lucide-react";
import { ControlsBoard } from "./ControlsBoard";

export const dynamic = "force-dynamic";

export default async function ControlsPage({
  searchParams,
}: {
  searchParams: Promise<{ framework?: string }>;
}) {
  const user = await requireUser();
  // The core workspace is the DPDP workspace — default to DPDP so a standalone
  // framework's controls (e.g. SEBI's 90 native standards) never leak in. The
  // framework switcher can still widen the scope via ?framework=.
  const rawFramework = (await searchParams).framework;
  const framework = rawFramework ? normalizeFramework(rawFramework) : "dpdp";
  const fwFilter = framework === "all" ? undefined : framework;

  // Resolve the latest assessment that covers the selected framework. If the
  // user completed an assessment with a different framework (e.g. ISO-27001),
  // fall back to whatever their most recent assessment is so controls still
  // surface instead of showing an empty state. In that fallback case, drop
  // the framework filter so getControlsBoard's card-level filter doesn't
  // strip every card.
  let latest: { id: string } | null = null;
  let effectiveFramework: string | undefined = fwFilter;
  if (user.orgId) {
    const frameworkFiltered = await prisma.assessment.findFirst({
      where: {
        orgId: user.orgId,
        ...(fwFilter ? { frameworkIds: { has: fwFilter } } : {}),
      },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    if (frameworkFiltered) {
      latest = frameworkFiltered;
    } else {
      latest = await prisma.assessment.findFirst({
        where: { orgId: user.orgId },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      });
      if (latest && fwFilter) effectiveFramework = undefined;
    }
  }

  // Self-heal scope so the board/matrix reflect newly-seeded controls even if
  // the user never opens the checklist. SEBI reconciles via its own path.
  if (latest && effectiveFramework !== "sebi_cscrf") {
    await reconcileAssessmentScope(latest.id);
  }

  const cards = user.orgId
    ? await getControlsBoard(user.orgId, effectiveFramework, latest?.id)
    : [];

  return (
    <Section>
      <PageHeader
        eyebrow="Control library"
        icon={<ClipboardCheck className="h-3.5 w-3.5" />}
        title="Controls"
        subtitle="Every control across your frameworks — status, evidence and ownership in one place."
      />

      {cards.length === 0 ? (
        <Card className="mt-8 flex flex-col items-center text-center">
          <p className="text-muted-foreground max-w-sm text-sm">
            No controls yet. Run an assessment to populate your control library.
          </p>
          <Button href="/compliance" className="mt-5">
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            Start an assessment
          </Button>
        </Card>
      ) : (
        <ControlsBoard
          cards={cards}
          assessmentId={latest?.id ?? null}
          canEdit={hasRole(user.role, "ADMIN")}
          framework={framework}
        />
      )}
    </Section>
  );
}
