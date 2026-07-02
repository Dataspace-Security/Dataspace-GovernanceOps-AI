import { Card } from "@/components/ui";
import { Store } from "lucide-react";
import type { SourceRow } from "@/lib/consent/sources";

const LABELS: Record<string, string> = {
  pos: "Point of sale",
  app: "Mobile app",
  website: "Website",
  loyalty: "Loyalty program",
  account: "Account",
  portal: "Portal",
  manual: "Manual",
  unknown: "Unknown",
};

/** EN-8: consent capture broken down by collection channel (display-only). */
export function ConsentSources({ rows }: { rows: SourceRow[] }) {
  if (rows.length === 0) return null;
  const max = Math.max(...rows.map((r) => r.total), 1);

  return (
    <Card className="mt-6">
      <div className="flex items-center gap-2">
        <span className="bg-accent text-primary grid h-8 w-8 place-items-center rounded-lg">
          <Store className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold">Consent collection sources</p>
          <p className="text-muted-foreground text-xs">
            Where and how consent was obtained — volume and grant rate per
            channel.
          </p>
        </div>
      </div>

      <ul className="mt-4 space-y-3">
        {rows.map((r) => (
          <li key={r.source}>
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold">
                {LABELS[r.source] ?? r.source}
              </span>
              <span className="text-muted-foreground tabular-nums">
                {r.total} captured · {r.rate}% granted
              </span>
            </div>
            <div className="bg-surface-muted mt-1 h-2 overflow-hidden rounded-full">
              <div
                className="bg-primary h-full rounded-full"
                style={{
                  width: `${Math.max(3, Math.round((100 * r.total) / max))}%`,
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
