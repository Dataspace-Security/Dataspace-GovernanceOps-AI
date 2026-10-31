import { getOrgActionPlan } from "@/lib/compliance/action-center";
import type { ActionView } from "@/lib/compliance/action-center";
import { Card, KPICard, StatusChip } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { TaskStatusSelect } from "./TaskStatusSelect";

const PRIORITY_TONE = {
  critical: "bad",
  high: "bad",
  med: "risk",
  low: "idle",
} as const;

const VIEWS = [
  ["active", "Active"],
  ["closed", "Closed"],
  ["all", "All"],
] as const;

/**
 * Accepted-action-plan task board (KPIs + view tabs + task table). Shared by
 * the core Action Center (/action-center, framework-switchable) and the SEBI
 * workspace's in-place task page (/sebi/tasks) so standalone-framework tasks
 * are visible from the workspace that created them.
 */
export async function ActionCenterView({
  orgId,
  framework,
  view,
  basePath,
  frameworkParam,
  assessmentHref,
  scope = "mapping",
}: {
  orgId: string;
  framework: string;
  view: ActionView;
  /** Page the view tabs link back to (e.g. /action-center, /sebi/tasks). */
  basePath: string;
  /** ?framework= value to preserve on tab links (core Action Center only). */
  frameworkParam?: string;
  /** Fixed task-row link (SEBI's single in-place assessment); defaults to /compliance/[id]. */
  assessmentHref?: string;
  /** "assessment" = only that framework's own assessment tasks (no crosswalk). */
  scope?: "mapping" | "assessment";
}) {
  const { rows, counts } = await getOrgActionPlan(
    orgId,
    framework,
    view,
    scope,
  );

  return (
    <>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
        <KPICard label="Critical" value={counts.critical} variant="danger" />
        <KPICard label="High" value={counts.high} variant="warning" />
        <KPICard label="Medium" value={counts.med} variant="default" />
        <KPICard label="Low" value={counts.low} variant="default" />
        <KPICard label="Total open" value={counts.total} variant="default" />
      </div>

      <div className="mt-6 flex gap-1.5">
        {VIEWS.map(([v, label]) => {
          const qs = new URLSearchParams();
          if (frameworkParam) qs.set("framework", frameworkParam);
          if (v !== "active") qs.set("view", v);
          const href = qs.toString()
            ? `${basePath}?${qs.toString()}`
            : basePath;
          return (
            <Link
              key={v}
              href={href}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                view === v
                  ? "bg-primary text-primary-foreground"
                  : "border-border hover:bg-surface-muted border"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </div>

      <Card className="mt-3" padded={false}>
        <div className="border-border border-b px-5 py-3 text-sm font-semibold">
          {view === "closed"
            ? "Closed actions"
            : view === "all"
              ? "All actions"
              : "Open actions"}{" "}
          ({rows.length})
        </div>
        {rows.length === 0 ? (
          <p className="text-muted-foreground px-5 py-8 text-center text-sm">
            {view === "closed"
              ? "No closed actions yet."
              : "No open actions. Accept items from an assessment's action plan to track them here."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-muted-foreground border-border border-b text-left text-xs tracking-wide uppercase">
                  <th className="px-5 py-2 font-semibold">Priority</th>
                  <th className="px-5 py-2 font-semibold">Task</th>
                  <th className="px-5 py-2 font-semibold">Owner</th>
                  <th className="px-5 py-2 font-semibold">Due</th>
                  <th className="px-5 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-surface-muted">
                    <td className="px-5 py-3">
                      <StatusChip tone={PRIORITY_TONE[r.priority]}>
                        {r.priority}
                      </StatusChip>
                    </td>
                    <td className="px-5 py-3">
                      <Link
                        href={assessmentHref ?? `/compliance/${r.assessmentId}`}
                        className="hover:text-primary font-medium"
                      >
                        {r.title}
                      </Link>
                      <p className="text-muted-foreground text-xs">
                        {r.control}
                      </p>
                    </td>
                    <td className="text-muted-foreground px-5 py-3">
                      {r.owner ?? "—"}
                    </td>
                    <td className="text-muted-foreground px-5 py-3">
                      {r.dueDate ?? "—"}
                    </td>
                    <td className="px-5 py-3">
                      <TaskStatusSelect id={r.id} status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
