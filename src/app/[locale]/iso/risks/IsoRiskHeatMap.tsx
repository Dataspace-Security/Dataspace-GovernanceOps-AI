import { Card, HeatMap, type HeatCell } from "@/components/ui";
import {
  bandTone,
  type HeatGrid,
  type RiskHeatMap,
} from "@/lib/iso/risk-heatmap";

const IMPACT_ROWS = ["5", "4", "3", "2", "1"]; // top = worst impact
const LIKELIHOOD_COLS = ["1", "2", "3", "4", "5"];

function gridCell(grid: HeatGrid): (row: string, col: string) => HeatCell {
  const byKey = new Map(
    grid.cells.map((c) => [`${c.likelihood}x${c.impact}`, c] as const),
  );
  return (row, col) => {
    const cell = byKey.get(`${Number(col)}x${Number(row)}`);
    if (!cell) return { tone: "none", count: 0 };
    return {
      tone: cell.count > 0 ? bandTone(cell.band) : "none",
      count: cell.count,
      title: `Likelihood ${cell.likelihood} × Impact ${cell.impact} — score ${cell.score} (${cell.band})${
        cell.count > 0
          ? `: ${cell.count} risk${cell.count === 1 ? "" : "s"}`
          : ""
      }`,
    };
  };
}

function MatrixPanel({ title, grid }: { title: string; grid: HeatGrid }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        <span className="text-muted-foreground text-xs">
          {grid.placed} placed
        </span>
      </div>
      <div className="flex gap-2">
        <div
          className="text-muted-foreground grid place-items-center text-[10px] font-semibold tracking-wide"
          style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
          aria-hidden
        >
          Impact →
        </div>
        <div>
          <HeatMap
            rows={IMPACT_ROWS}
            cols={LIKELIHOOD_COLS}
            getCell={gridCell(grid)}
          />
          <p className="text-muted-foreground mt-1 text-center text-[10px] font-semibold tracking-wide">
            Likelihood →
          </p>
        </div>
      </div>
    </div>
  );
}

export function IsoRiskHeatMap({ map }: { map: RiskHeatMap }) {
  const m = map.movement;
  return (
    <Card className="mb-6 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">Risk heat map</h2>
          <p className="text-muted-foreground text-xs">
            Likelihood × impact (ISO 27005) — inherent risk vs residual after
            treatment (clause 6.1.3)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="flex items-center gap-1.5">
            <span className="bg-success/20 inline-block h-3 w-3 rounded" /> Low
          </span>
          <span className="flex items-center gap-1.5">
            <span className="bg-warning/25 inline-block h-3 w-3 rounded" />{" "}
            Medium
          </span>
          <span className="flex items-center gap-1.5">
            <span className="bg-danger/25 inline-block h-3 w-3 rounded" /> High
            / critical
          </span>
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <MatrixPanel title="Inherent" grid={map.inherent} />
        <MatrixPanel title="Residual (after treatment)" grid={map.residual} />
      </div>

      <div className="text-muted-foreground mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {map.inherent.placed === 0 ? (
          <span>
            No active risks scored yet — add risks to populate the map.
          </span>
        ) : (
          <>
            <span>
              <span className="text-success font-semibold">{m.improved}</span>{" "}
              reduced to a lower band after treatment
            </span>
            <span>
              <span className="font-semibold">{m.unchanged}</span> unchanged
            </span>
            {m.worsened > 0 && (
              <span>
                <span className="text-danger font-semibold">{m.worsened}</span>{" "}
                increased
              </span>
            )}
            {map.residualMissing > 0 && (
              <span>
                <span className="text-warning font-semibold">
                  {map.residualMissing}
                </span>{" "}
                active risk{map.residualMissing === 1 ? "" : "s"} without a
                residual score
              </span>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
