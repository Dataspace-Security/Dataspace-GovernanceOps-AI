import { Card } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { ControlCard, ControlCardStatus } from "@/lib/program/queries";

const CELL_TONE: Record<ControlCardStatus, string> = {
  implemented: "bg-success/75",
  in_progress: "bg-warning/75",
  not_started: "bg-danger/65",
};
const CELL_LABEL: Record<ControlCardStatus, string> = {
  implemented: "Implemented",
  in_progress: "In progress",
  not_started: "Not started",
};

/**
 * Control × framework compliance heat-grid: each cell where a control maps to
 * a framework is tinted by the control's live assessment status (one answer
 * set scores every mapped framework). Hook-free so the DPDP Controls Center
 * (client) and the SEBI workspace page (server) can both render it.
 */
export function CoverageMatrix({
  cards,
  frameworks,
  fwLabel,
}: {
  cards: ControlCard[];
  frameworks: string[];
  fwLabel: (key: string) => string;
}) {
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-border border-b text-left">
            <th className="py-2 pr-3 font-semibold">Control</th>
            {frameworks.map((f) => (
              <th
                key={f}
                className="px-2 py-2 text-center text-xs font-semibold"
              >
                {fwLabel(f)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cards.map((c) => (
            <tr key={c.controlId} className="border-border/60 border-b">
              <td className="py-2 pr-3">
                <span className="text-text-tertiary text-[11px] font-semibold">
                  {c.code}
                </span>{" "}
                <span className="font-medium">{c.title}</span>
              </td>
              {frameworks.map((f) => (
                <td key={f} className="px-2 py-2 text-center">
                  {c.frameworks.includes(f) ? (
                    <span
                      title={`${c.code} · ${fwLabel(f)}: ${CELL_LABEL[c.status]}`}
                      className={cn(
                        "inline-block h-4 w-8 rounded-sm align-middle",
                        CELL_TONE[c.status],
                      )}
                    />
                  ) : (
                    <span className="text-text-tertiary" aria-hidden>
                      ·
                    </span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="text-muted-foreground mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
        {(Object.keys(CELL_TONE) as ControlCardStatus[]).map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span
              className={cn("inline-block h-3 w-5 rounded-sm", CELL_TONE[s])}
            />
            {CELL_LABEL[s]}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="text-text-tertiary">·</span> Not mapped to this
          framework
        </span>
      </div>
    </Card>
  );
}
