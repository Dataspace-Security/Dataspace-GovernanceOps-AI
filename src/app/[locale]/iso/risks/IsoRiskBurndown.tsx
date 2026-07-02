import { Card } from "@/components/ui";
import { Sparkline } from "@/components/ui-kit";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import type { BurndownSeries } from "@/lib/iso/risk-burndown";
import { IsoRiskBurndownCapture } from "./IsoRiskBurndownCapture";

const DIR = {
  down: { icon: TrendingDown, cls: "text-success", label: "improving" },
  up: { icon: TrendingUp, cls: "text-danger", label: "worsening" },
  flat: { icon: Minus, cls: "text-muted-foreground", label: "unchanged" },
  none: { icon: Minus, cls: "text-muted-foreground", label: "no trend yet" },
} as const;

export function IsoRiskBurndown({ series }: { series: BurndownSeries }) {
  const dir = DIR[series.direction];
  const DirIcon = dir.icon;
  const elevated = series.latest?.elevated ?? 0;

  return (
    <Card className="mb-6 p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">Risk-treatment burndown</h2>
          <p className="text-muted-foreground text-xs">
            High &amp; critical active risks over time (clause 6.1.3 / 8.3) —
            target 0
          </p>
        </div>
        <IsoRiskBurndownCapture />
      </div>

      {series.count === 0 ? (
        <p className="text-muted-foreground text-sm">
          No snapshots yet. Capture one to start tracking how your serious risks
          reduce over time.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold tabular-nums">
                {elevated}
              </span>
              <span className="text-muted-foreground text-sm">
                elevated risk{elevated === 1 ? "" : "s"} now
              </span>
              {series.atTarget && (
                <span className="bg-success/15 text-success rounded-full px-2 py-0.5 text-[11px] font-semibold">
                  at target
                </span>
              )}
            </div>
            <div className={`mt-1 flex items-center gap-1 text-xs ${dir.cls}`}>
              <DirIcon className="h-4 w-4" />
              <span className="font-medium">{dir.label}</span>
              {series.count >= 2 && (
                <span className="text-muted-foreground">
                  · {series.elevatedDelta > 0 ? "+" : ""}
                  {series.elevatedDelta} since {series.first?.date} ·{" "}
                  {series.count} snapshots
                </span>
              )}
            </div>
          </div>

          {series.count >= 2 && (
            <Sparkline
              values={series.points.map((p) => p.elevated)}
              stroke="var(--danger)"
              width={180}
              height={40}
            />
          )}

          {series.latest && (
            <div className="text-muted-foreground flex gap-5 text-xs">
              <span>
                <span className="text-foreground block text-base font-semibold tabular-nums">
                  {series.latest.openTotal}
                </span>
                active
              </span>
              <span>
                <span className="text-foreground block text-base font-semibold tabular-nums">
                  {series.latest.untreated}
                </span>
                untreated
              </span>
              <span>
                <span className="text-foreground block text-base font-semibold tabular-nums">
                  {series.latest.residualAccepted}
                </span>
                residual accepted
              </span>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
