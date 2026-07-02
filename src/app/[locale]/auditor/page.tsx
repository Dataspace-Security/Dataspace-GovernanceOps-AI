import { ClipboardCheck, ArrowRight, ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAuditor, getAuditorScopes } from "@/lib/auditor";
import { getAuditorFrameworkView } from "@/lib/auditor/queries";
import { countOpenFindings } from "@/lib/auditor/findings";
import { frameworkLabel } from "@/lib/auditor/frameworks";
import { Section, Card, StatusChip, Badge } from "@/components/ui";
import { Link } from "@/i18n/navigation";

export const dynamic = "force-dynamic";

export default async function AuditorHomePage() {
  const user = await requireAuditor();
  const scopes = await getAuditorScopes(user.id);
  const orgId = user.orgId ?? scopes[0]?.orgId ?? null;

  const org = orgId
    ? await prisma.organization.findUnique({
        where: { id: orgId },
        select: { name: true },
      })
    : null;

  const cards = orgId
    ? await Promise.all(
        scopes.map(async (s) => {
          const view = await getAuditorFrameworkView(orgId, s.framework);
          const openFindings = await countOpenFindings(orgId, s.framework);
          return { framework: s.framework, view, openFindings };
        }),
      )
    : [];

  return (
    <Section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-muted-foreground flex items-center gap-2 text-xs font-bold tracking-wide uppercase">
            <ShieldCheck className="h-4 w-4" /> External auditor
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
            Audit portal
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {org ? `${org.name} · ` : ""}Read-only access to the controls and
            gaps for your engaged frameworks.
          </p>
        </div>
        <Badge variant="neutral">Read-only</Badge>
      </div>

      {cards.length === 0 ? (
        <Card className="mt-8 text-center">
          <p className="text-muted-foreground text-sm">
            You don&apos;t have any framework engagements yet. Your
            client&apos;s administrator grants access per framework — once they
            do, it appears here.
          </p>
        </Card>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {cards.map(({ framework, view, openFindings }) => {
            const tone =
              view.counts.critical > 0
                ? "bad"
                : view.counts.warning > 0
                  ? "risk"
                  : "ok";
            const gaps = view.counts.critical + view.counts.warning;
            return (
              <Link key={framework} href={`/auditor/${framework}`}>
                <Card hover className="ac-lift flex h-full flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex items-center gap-2 font-semibold">
                      <ClipboardCheck className="text-primary h-4 w-4" />
                      {frameworkLabel(framework)}
                    </span>
                    <StatusChip tone={tone}>
                      {view.counts.total === 0
                        ? "No assessment"
                        : `${gaps} gap${gaps === 1 ? "" : "s"}`}
                    </StatusChip>
                  </div>
                  <p className="text-muted-foreground mt-2 flex-1 text-sm">
                    {view.counts.total} controls · {view.counts.critical} open ·{" "}
                    {view.counts.warning} partial · {view.counts.evidence}{" "}
                    evidence
                    {openFindings > 0
                      ? ` · ${openFindings} open finding${openFindings === 1 ? "" : "s"}`
                      : ""}
                  </p>
                  <span className="text-primary mt-3 inline-flex items-center gap-1 text-xs font-semibold">
                    Open review <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </Section>
  );
}
