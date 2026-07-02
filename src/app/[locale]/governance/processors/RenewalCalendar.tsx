import { StatusChip } from "@/components/ui";
import { CalendarClock } from "lucide-react";
import type { RenewalItem } from "@/lib/campaign/renewals";

/** EN-9: upcoming + overdue DPA / attestation renewals (display-only). */
export function RenewalCalendar({ items }: { items: RenewalItem[] }) {
  return (
    <div className="border-border bg-card rounded-card mt-3 border p-4">
      <div className="flex items-center gap-2">
        <span className="bg-accent text-primary grid h-8 w-8 place-items-center rounded-lg">
          <CalendarClock className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold">Renewal calendar</p>
          <p className="text-muted-foreground text-xs">
            DPA and attestation renewals due in the next 90 days.
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-muted-foreground mt-4 text-sm">
          Nothing due in the next 90 days.
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {items.map((r, i) => (
            <li
              key={`${r.label}-${r.kind}-${i}`}
              className="border-border rounded-btn flex flex-wrap items-center gap-2 border p-2.5"
            >
              <StatusChip tone="idle">{r.kind}</StatusChip>
              <span className="text-sm font-semibold">{r.label}</span>
              <span className="text-muted-foreground text-xs">
                due {r.dueAt}
              </span>
              <span className="ml-auto">
                {r.overdue ? (
                  <StatusChip tone="bad">
                    overdue {Math.abs(r.daysUntil)}d
                  </StatusChip>
                ) : (
                  <StatusChip tone={r.daysUntil <= 14 ? "risk" : "ok"}>
                    in {r.daysUntil}d
                  </StatusChip>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
