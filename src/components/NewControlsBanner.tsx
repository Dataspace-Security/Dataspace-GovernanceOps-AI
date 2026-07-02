import { Megaphone, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { RECONCILE_ADDED } from "@/lib/compliance/engine";
import { Link } from "@/i18n/navigation";

/**
 * "N new controls were added by a regulatory update" notice. Counts the items
 * the scope reconciler appended (applicabilityReason = regulatory-update) that
 * are still unanswered, and names the triggering regwatch update(s) when the
 * new controls appear in a published update's impacted-controls list. Renders
 * nothing once the new items are answered — the score is "restored" and the
 * dip is explained, so the banner retires itself.
 */
export async function NewControlsBanner({
  assessmentId,
  showFeedLink = false,
}: {
  assessmentId: string;
  /** Link to the regulatory feed (DPDP workspace only — SEBI omits it). */
  showFeedLink?: boolean;
}) {
  const fresh = await prisma.assessmentItem.findMany({
    where: {
      assessmentId,
      applicabilityReason: RECONCILE_ADDED,
      status: "not_implemented",
      applicable: true,
    },
    select: { universalControlId: true },
  });
  if (fresh.length === 0) return null;

  const controlIds = [...new Set(fresh.map((i) => i.universalControlId))];
  const updates = await prisma.regulatoryUpdate.findMany({
    where: { impactedControls: { some: { id: { in: controlIds } } } },
    orderBy: { publishedAt: "desc" },
    take: 2,
    select: { title: true },
  });

  const n = controlIds.length;
  return (
    <div className="border-warning/40 bg-warning-bg mb-6 flex flex-wrap items-center gap-3 rounded-lg border px-4 py-3">
      <Megaphone className="text-warning h-5 w-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 text-sm">
        <span className="font-semibold">
          {n} new {n === 1 ? "control was" : "controls were"} added by a
          regulatory update
        </span>{" "}
        <span className="text-muted-foreground">
          — your readiness dipped because the bar moved, not because anything
          regressed. Answer {n === 1 ? "it" : "them"} to restore your score.
        </span>
        {updates.length > 0 && (
          <span className="text-muted-foreground">
            {" "}
            Triggered by: {updates.map((u) => `“${u.title}”`).join(", ")}.
          </span>
        )}
      </div>
      {showFeedLink && (
        <Link
          href="/governance/regulatory"
          className="text-primary inline-flex shrink-0 items-center gap-1 text-sm font-semibold hover:underline"
        >
          Regulatory feed <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  );
}
