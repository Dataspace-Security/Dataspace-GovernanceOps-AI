import { notFound, redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { hasPlanFeature } from "@/lib/billing";
import { getIncident } from "@/lib/incident/queries";
import {
  boardDeadline,
  clockStatus,
  hoursToDeadline,
  principalClockStatus,
} from "@/lib/incident/clock";
import { Card, PageHeader, Section, StatusChip } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { ShieldAlert } from "lucide-react";
import { IncidentWorkflow } from "./IncidentWorkflow";
import { getBreachNotices } from "@/lib/governance/breach-queries";
import { BreachNotices } from "./BreachNotices";

export const dynamic = "force-dynamic";

const CLOCK_TONE = {
  on_track: "ok",
  due_soon: "risk",
  overdue: "bad",
  done: "idle",
} as const;

export default async function IncidentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const locale = await getLocale();
  if (!user.orgId || !(await hasPlanFeature(user.orgId, "governance"))) {
    redirect(`/${locale}/dashboard`);
  }
  const { id } = await params;
  const inc = await getIncident(id, user.orgId);
  if (!inc) notFound();
  const notices = await getBreachNotices(user.orgId, inc.id);

  const now = new Date();
  const deadline = boardDeadline(inc.discoveredAt);
  // "done" only when the Board was actually notified — closing an incident
  // without notifying does NOT satisfy the obligation, so it must not read green.
  const clock =
    inc.status === "closed" && !inc.boardNotifiedAt
      ? "overdue"
      : clockStatus(deadline, now, inc.boardNotifiedAt);
  const hours = hoursToDeadline(deadline, now);
  // S46-4: §8(6) — affected-principal notification tracked as its own clock,
  // with the same closed-but-unnotified guard.
  const principalClock =
    inc.status === "closed" && !inc.principalsNotifiedAt
      ? "overdue"
      : principalClockStatus(inc.discoveredAt, now, inc.principalsNotifiedAt);
  const closed = inc.status === "closed";

  return (
    <Section>
      <Link
        href="/governance/incidents"
        className="text-muted-foreground text-sm hover:underline"
      >
        ← All incidents
      </Link>
      <PageHeader
        className="mt-3"
        eyebrow="Incident"
        icon={<ShieldAlert className="h-3.5 w-3.5" />}
        title={<>{inc.title}</>}
        subtitle={
          <span className="capitalize">
            {inc.type.replace(/_/g, " ")} · {inc.severity} severity · discovered{" "}
            {inc.discoveredAt.toISOString().slice(0, 10)}
          </span>
        }
        actions={
          <span className="flex items-center gap-2">
            <StatusChip tone={CLOCK_TONE[clock]}>
              {clock === "done"
                ? "Board notified"
                : clock === "overdue"
                  ? `Board notice overdue`
                  : `${hours}h to Board notice`}
            </StatusChip>
            <StatusChip tone={CLOCK_TONE[principalClock]}>
              {principalClock === "done"
                ? "Principals notified"
                : principalClock === "overdue"
                  ? "Principal notice overdue"
                  : "Principal notice pending"}
            </StatusChip>
          </span>
        }
      />

      <div className="mt-6 grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-3">
          <Card>
            <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
              Incident details
            </p>
            <p className="mt-2 text-sm whitespace-pre-wrap">
              {inc.description || "No description provided."}
            </p>
            <div className="text-text-tertiary mt-3 grid grid-cols-2 gap-2 text-xs">
              <span>Affected: {inc.affectedCount ?? "—"}</span>
              <span>
                Data:{" "}
                {inc.dataCategories.length
                  ? inc.dataCategories.join(", ")
                  : "—"}
              </span>
              <span>
                Board notified:{" "}
                {inc.boardNotifiedAt
                  ? inc.boardNotifiedAt.toISOString().slice(0, 10)
                  : "—"}
              </span>
              <span>
                Principals notified:{" "}
                {inc.principalsNotifiedAt
                  ? inc.principalsNotifiedAt.toISOString().slice(0, 10)
                  : "—"}
              </span>
            </div>
            {inc.rootCause && (
              <div className="border-border mt-3 border-t pt-3">
                <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                  Post-incident review
                </p>
                <p className="mt-1 text-sm whitespace-pre-wrap">
                  {inc.rootCause}
                </p>
              </div>
            )}
          </Card>

          <Card>
            <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
              Timeline
            </p>
            <ol className="mt-3 space-y-2.5">
              {inc.events.map((e) => (
                <li key={e.id} className="flex gap-3 text-sm">
                  <span className="bg-primary mt-1.5 h-2 w-2 shrink-0 rounded-full" />
                  <div className="min-w-0">
                    <span className="font-medium capitalize">
                      {e.action.replace(/_/g, " ")}
                    </span>
                    {e.note && (
                      <span className="text-muted-foreground"> — {e.note}</span>
                    )}
                    <span className="text-text-tertiary block text-[11px]">
                      {e.createdAt.toISOString().slice(0, 16).replace("T", " ")}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <BreachNotices incidentId={inc.id} notices={notices} />
        </div>

        {!closed && (
          <IncidentWorkflow
            id={inc.id}
            title={inc.title}
            boardNotified={!!inc.boardNotifiedAt}
            principalsNotified={!!inc.principalsNotifiedAt}
          />
        )}
      </div>
    </Section>
  );
}
