import { notFound } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAuditorFramework } from "@/lib/auditor";
import {
  getAuditorFrameworkView,
  getAuditorEvidence,
} from "@/lib/auditor/queries";
import { listFindings } from "@/lib/auditor/findings";
import {
  AUDITABLE_FRAMEWORK_KEYS,
  frameworkLabel,
} from "@/lib/auditor/frameworks";
import { Section, Card, Stat, StatusChip, Badge } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { ControlHealthStatus } from "@/lib/program/queries";
import { AuditorFindings } from "./AuditorFindings";

export const dynamic = "force-dynamic";

const TONE: Record<ControlHealthStatus, "ok" | "risk" | "bad"> = {
  healthy: "ok",
  warning: "risk",
  critical: "bad",
};

export default async function AuditorFrameworkPage({
  params,
}: {
  params: Promise<{ framework: string }>;
}) {
  const { framework } = await params;
  if (!AUDITABLE_FRAMEWORK_KEYS.includes(framework)) notFound();

  // Asserts the auditor holds this framework in their org, else redirects.
  const { user, orgId } = await requireAuditorFramework(framework);

  const [org, view, findings] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true },
    }),
    getAuditorFrameworkView(orgId, framework),
    listFindings(orgId, framework, user.id),
  ]);
  const evidence = view.assessmentId
    ? await getAuditorEvidence(view.assessmentId)
    : [];

  return (
    <Section>
      <Link
        href="/auditor"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> Audit portal
      </Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-muted-foreground flex items-center gap-2 text-xs font-bold tracking-wide uppercase">
            <ShieldCheck className="h-4 w-4" /> {org?.name ?? "Organisation"}
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
            {frameworkLabel(framework)}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Controls, gaps and evidence — read-only auditor view.
          </p>
        </div>
        <Badge variant="neutral">Read-only</Badge>
      </div>

      {view.assessmentId === null ? (
        <Card className="mt-8 text-center">
          <p className="text-muted-foreground text-sm">
            No {frameworkLabel(framework)} assessment has been run for this
            organisation yet, so there are no controls to review.
          </p>
        </Card>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Controls" value={String(view.counts.total)} />
            <Stat label="Open gaps" value={String(view.counts.critical)} />
            <Stat label="Partial" value={String(view.counts.warning)} />
            <Stat label="Evidence" value={String(view.counts.evidence)} />
          </div>

          {/* Controls */}
          <h2 className="mt-10 text-lg font-bold">Controls</h2>
          <Card padded={false} className="mt-3 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted text-muted-foreground text-left text-xs">
                <tr>
                  <th className="px-4 py-2 font-semibold">Code</th>
                  <th className="px-4 py-2 font-semibold">Control</th>
                  <th className="px-4 py-2 font-semibold">Status</th>
                  <th className="px-4 py-2 text-right font-semibold">
                    Evidence
                  </th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {view.controls.map((c) => (
                  <tr key={c.controlId}>
                    <td className="text-text-tertiary px-4 py-2 font-mono text-xs">
                      {c.code}
                    </td>
                    <td className="px-4 py-2">{c.title}</td>
                    <td className="px-4 py-2">
                      <StatusChip tone={TONE[c.status]}>
                        {c.statusLabel}
                      </StatusChip>
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {c.evidenceCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {/* Gaps */}
          <h2 className="mt-10 text-lg font-bold">
            Gaps{" "}
            <span className="text-muted-foreground text-sm font-normal">
              ({view.gaps.length})
            </span>
          </h2>
          {view.gaps.length === 0 ? (
            <Card className="mt-3">
              <p className="text-muted-foreground text-sm">
                No open gaps — every applicable control is implemented with
                evidence.
              </p>
            </Card>
          ) : (
            <Card padded={false} className="mt-3 overflow-hidden">
              <ul className="divide-border divide-y">
                {view.gaps.map((g) => (
                  <li
                    key={g.controlId}
                    className="flex items-start gap-3 px-4 py-2.5"
                  >
                    <StatusChip tone={TONE[g.status]}>
                      {g.statusLabel}
                    </StatusChip>
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        <span className="text-text-tertiary mr-1.5 font-mono text-[11px]">
                          {g.code}
                        </span>
                        {g.title}
                      </p>
                      <p className="text-text-tertiary text-[11px]">
                        {g.reason}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* Evidence */}
          <h2 className="mt-10 text-lg font-bold">
            Evidence{" "}
            <span className="text-muted-foreground text-sm font-normal">
              ({evidence.length})
            </span>
          </h2>
          {evidence.length === 0 ? (
            <Card className="mt-3">
              <p className="text-muted-foreground text-sm">
                No evidence has been attached for this framework yet.
              </p>
            </Card>
          ) : (
            <Card padded={false} className="mt-3 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-surface-muted text-muted-foreground text-left text-xs">
                  <tr>
                    <th className="px-4 py-2 font-semibold">Evidence</th>
                    <th className="px-4 py-2 font-semibold">Control</th>
                    <th className="px-4 py-2 font-semibold">Kind</th>
                    <th className="px-4 py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {evidence.map((e) => (
                    <tr key={e.id}>
                      <td className="px-4 py-2">{e.label}</td>
                      <td className="text-muted-foreground px-4 py-2">
                        {e.control}
                      </td>
                      <td className="text-muted-foreground px-4 py-2 capitalize">
                        {e.kind}
                      </td>
                      <td className="px-4 py-2 capitalize">{e.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {/* Findings (the auditor's one write path) */}
          <h2 className="mt-10 text-lg font-bold">Audit findings</h2>
          <Card className="mt-3">
            <AuditorFindings
              framework={framework}
              controls={view.controls.map((c) => ({
                code: c.code,
                title: c.title,
              }))}
              findings={findings}
            />
          </Card>
        </>
      )}
    </Section>
  );
}
