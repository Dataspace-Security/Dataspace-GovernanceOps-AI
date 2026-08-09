import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasRole } from "@/lib/utils";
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

  // Resolve the user's latest assessment — this is the single source of truth
  // for which controls to show. No hardcoded framework defaults.
  let latest: { id: string; frameworkIds: string[] } | null = null;
  if (user.orgId) {
    latest = await prisma.assessment.findFirst({
      where: { orgId: user.orgId },
      orderBy: { createdAt: "desc" },
      select: { id: true, frameworkIds: true },
    });
  }

  // No assessment → show empty state, prompt user to run one.
  if (!latest) {
    return (
      <Section>
        <PageHeader
          eyebrow="Control library"
          icon={<ClipboardCheck className="h-3.5 w-3.5" />}
          title="Controls"
          subtitle="Controls populate automatically after you complete an assessment."
        />
        <Card className="mt-8 flex flex-col items-center text-center">
          <p className="text-muted-foreground max-w-sm text-sm">
            No assessment yet. Complete an assessment to see your control library.
          </p>
          <Button href="/compliance" className="mt-5">
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            Start an assessment
          </Button>
        </Card>
      </Section>
    );
  }

  const latestId: string = latest.id;

  // Reconcile scope so the board reflects the current control catalog.
  await reconcileAssessmentScope(latestId);

  // Framework filter: if the assessment covers one framework, filter by it;
  // if multi-framework or explicitly requested, pass the filter through.
  const rawFramework = (await searchParams).framework;
  const fwFilter = rawFramework
    ? rawFramework === "all"
      ? undefined
      : rawFramework
    : latest.frameworkIds.length === 1
      ? latest.frameworkIds[0]
      : undefined;

  const cards = await getControlsBoard(user.orgId, fwFilter, latestId as string);

  return (
    <Section>
      <PageHeader
        eyebrow="Control library"
        icon={<ClipboardCheck className="h-3.5 w-3.5" />}
        title="Controls"
        subtitle={`${latest.frameworkIds.length === 1 ? latest.frameworkIds[0].toUpperCase() : "All frameworks"} — ${cards.length} controls`}
      />

      {cards.length === 0 ? (
        <Card className="mt-8 flex flex-col items-center text-center">
          <p className="text-muted-foreground max-w-sm text-sm">
            No controls matched this assessment. Try running a new assessment.
          </p>
          <Button href="/compliance" className="mt-5">
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            Start an assessment
          </Button>
        </Card>
      ) : (
        <ControlsBoard
          cards={cards}
          assessmentId={latest.id}
          canEdit={hasRole(user.role, "ADMIN")}
          framework={fwFilter ?? "dpdp"}
        />
      )}
    </Section>
  );
}
