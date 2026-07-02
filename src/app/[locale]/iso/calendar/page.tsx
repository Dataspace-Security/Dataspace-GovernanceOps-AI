import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, ListChecks } from "lucide-react";
import {
  deriveObligationStatus,
  obligationTypeLabel,
  type CalendarItem,
} from "@/lib/iso/obligations";
import { evidenceReviewItems } from "@/lib/iso/control-file";
import { objectiveReviewItems } from "@/lib/iso/objectives";
import { measureReviewItems } from "@/lib/iso/monitoring";
import { competenceReviewItems } from "@/lib/iso/competence";
import { communicationReviewItems } from "@/lib/iso/communication";
import { awarenessReviewItems } from "@/lib/iso/awareness";
import { supplierReviewItems } from "@/lib/iso/suppliers";
import { continuityTestItems } from "@/lib/iso/continuity";
import { vulnDueItems } from "@/lib/iso/vulnerability";
import { accessReviewDueItems } from "@/lib/iso/access-review";
import { legalReviewItems } from "@/lib/iso/legal";
import { partyReviewItems } from "@/lib/iso/parties";
import { contextReviewItems } from "@/lib/iso/context";
import { roleReviewItems } from "@/lib/iso/roles";
import { improvementDueItems } from "@/lib/iso/improvement";
import { changeDueItems } from "@/lib/iso/changes";
import { IsoCalendarBoard, type CalEvent } from "./IsoCalendarBoard";

export const dynamic = "force-dynamic";

const REVIEW_LABEL: Record<string, string> = {
  evidence_review: "Evidence review",
  objective_target: "Objective",
  measurement_due: "Measurement",
  competence_review: "Competence",
  communication_due: "Communication",
  awareness_due: "Awareness",
  supplier_review: "Supplier review",
  continuity_test: "Continuity test",
  vuln_due: "Vulnerability / backup",
  access_review: "Access review",
  legal_review: "Legal review",
  party_review: "Interested party",
  context_review: "Context issue",
  role_review: "Role review",
  improvement_due: "Improvement",
  change_due: "ISMS change",
};

export default async function IsoCalendarPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          ISMS Calendar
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

  const now = new Date();
  const [
    rows,
    evidenceRows,
    objectiveRows,
    measureRows,
    competenceRows,
    communicationRows,
    awarenessRows,
    supplierRows,
    continuityRows,
    vulnRows,
    accessReviewRows,
    legalRows,
    partyRows,
    contextRows,
    roleRows,
    improvementRows,
    changeRows,
  ] = await Promise.all([
    prisma.isoObligation.findMany({
      where: { orgId, completedAt: null },
      orderBy: { dueDate: "asc" },
    }),
    prisma.isoControlEvidence.findMany({
      where: { orgId, validUntil: { not: null } },
      select: { id: true, controlCode: true, label: true, validUntil: true },
    }),
    prisma.isoObjective.findMany({
      where: { orgId, dueDate: { not: null } },
      select: {
        id: true,
        title: true,
        ownerRole: true,
        status: true,
        dueDate: true,
      },
    }),
    prisma.isoMeasure.findMany({
      where: { orgId, lastMeasuredAt: { not: null } },
      select: {
        id: true,
        name: true,
        monitorRole: true,
        status: true,
        cadence: true,
        lastMeasuredAt: true,
      },
    }),
    prisma.isoCompetence.findMany({
      where: { orgId, nextReviewDate: { not: null } },
      select: {
        id: true,
        roleTitle: true,
        personName: true,
        nextReviewDate: true,
      },
    }),
    prisma.isoCommunication.findMany({
      where: { orgId, lastCommunicatedAt: { not: null } },
      select: {
        id: true,
        topic: true,
        ownerRole: true,
        status: true,
        cadence: true,
        lastCommunicatedAt: true,
      },
    }),
    prisma.isoAwarenessActivity.findMany({
      where: { orgId, lastDeliveredAt: { not: null } },
      select: {
        id: true,
        topic: true,
        ownerRole: true,
        status: true,
        cadence: true,
        lastDeliveredAt: true,
      },
    }),
    prisma.isoSupplier.findMany({
      where: { orgId, status: "active", reviewCadence: { not: "none" } },
      select: {
        id: true,
        name: true,
        ownerRole: true,
        status: true,
        reviewCadence: true,
        lastReviewedAt: true,
      },
    }),
    prisma.isoContinuityPlan.findMany({
      where: { orgId, status: "active", testCadence: { not: "none" } },
      select: {
        id: true,
        name: true,
        ownerRole: true,
        status: true,
        testCadence: true,
        lastTestedAt: true,
      },
    }),
    prisma.isoVulnerability.findMany({
      where: {
        orgId,
        status: { in: ["open", "in_progress"] },
        dueDate: { not: null },
      },
      select: {
        id: true,
        title: true,
        category: true,
        ownerRole: true,
        status: true,
        dueDate: true,
      },
    }),
    prisma.isoAccessReview.findMany({
      where: {
        orgId,
        status: { in: ["planned", "in_progress"] },
        dueDate: { not: null },
      },
      select: {
        id: true,
        name: true,
        reviewerRole: true,
        status: true,
        dueDate: true,
      },
    }),
    prisma.isoLegalRequirement.findMany({
      where: { orgId, nextReviewDate: { not: null } },
      select: { id: true, title: true, ownerRole: true, nextReviewDate: true },
    }),
    prisma.isoInterestedParty.findMany({
      where: { orgId, status: "active", nextReviewDate: { not: null } },
      select: {
        id: true,
        name: true,
        ownerRole: true,
        status: true,
        nextReviewDate: true,
      },
    }),
    prisma.isoContextIssue.findMany({
      where: {
        orgId,
        status: { not: "closed" },
        nextReviewDate: { not: null },
      },
      select: {
        id: true,
        title: true,
        ownerRole: true,
        status: true,
        nextReviewDate: true,
      },
    }),
    prisma.isoRole.findMany({
      where: { orgId, status: "active", nextReviewDate: { not: null } },
      select: {
        id: true,
        roleTitle: true,
        assignee: true,
        status: true,
        nextReviewDate: true,
      },
    }),
    prisma.isoImprovement.findMany({
      where: {
        orgId,
        targetDate: { not: null },
        status: { notIn: ["implemented", "rejected"] },
      },
      select: {
        id: true,
        title: true,
        ownerRole: true,
        status: true,
        targetDate: true,
      },
    }),
    prisma.isoChange.findMany({
      where: {
        orgId,
        targetDate: { not: null },
        status: { notIn: ["implemented", "rejected"] },
      },
      select: {
        id: true,
        title: true,
        ownerRole: true,
        status: true,
        targetDate: true,
      },
    }),
  ]);

  const obligationItems: CalendarItem[] = rows.map((o) => ({
    id: o.id,
    type: o.type,
    title: o.title,
    ownerRole: o.ownerRole,
    dueDate: o.dueDate,
    status: deriveObligationStatus(o.dueDate, o.completedAt, now),
  }));
  const items = [
    ...obligationItems,
    ...evidenceReviewItems(evidenceRows, now),
    ...objectiveReviewItems(objectiveRows, now),
    ...measureReviewItems(measureRows, now),
    ...competenceReviewItems(competenceRows, now),
    ...communicationReviewItems(communicationRows, now),
    ...awarenessReviewItems(awarenessRows, now),
    ...supplierReviewItems(supplierRows, now),
    ...continuityTestItems(continuityRows, now),
    ...vulnDueItems(vulnRows, now),
    ...accessReviewDueItems(accessReviewRows, now),
    ...legalReviewItems(legalRows, now),
    ...partyReviewItems(partyRows, now),
    ...contextReviewItems(contextRows, now),
    ...roleReviewItems(roleRows, now),
    ...improvementDueItems(improvementRows, now),
    ...changeDueItems(changeRows, now),
  ];

  // Serialise to plain, client-safe events (date-only string + label).
  const events: CalEvent[] = items.map((it) => ({
    id: it.id,
    dueIso: it.dueDate.toISOString().slice(0, 10),
    title: it.title,
    typeLabel: REVIEW_LABEL[it.type] ?? obligationTypeLabel(it.type),
    ownerRole: it.ownerRole ?? null,
    status: (["upcoming", "due", "overdue"].includes(it.status)
      ? it.status
      : "upcoming") as CalEvent["status"],
  }));

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>
      <div className="mt-2 mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            ISMS calendar
          </h1>
          <p className="text-muted-foreground mt-1 max-w-2xl text-sm">
            Obligations, reviews and audits by due date. Manage and complete
            them in the obligation register.
          </p>
        </div>
        <Link href="/iso/obligations">
          <Button variant="secondary" size="sm">
            <ListChecks className="mr-1 h-4 w-4" /> Register
          </Button>
        </Link>
      </div>

      <IsoCalendarBoard
        events={events}
        todayIso={now.toISOString().slice(0, 10)}
      />
    </div>
  );
}
