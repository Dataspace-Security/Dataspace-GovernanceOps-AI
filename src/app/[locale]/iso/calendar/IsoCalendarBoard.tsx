"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CalendarOff } from "lucide-react";

export type CalEvent = {
  id: string;
  dueIso: string; // YYYY-MM-DD
  title: string;
  typeLabel: string;
  ownerRole: string | null;
  status: "upcoming" | "due" | "overdue";
};

const CHIP: Record<CalEvent["status"], string> = {
  overdue: "bg-danger-bg text-danger",
  due: "bg-warning-bg text-warning",
  upcoming: "bg-accent text-accent-foreground",
};
const DOT: Record<CalEvent["status"], string> = {
  overdue: "bg-danger",
  due: "bg-warning",
  upcoming: "bg-primary",
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const localIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;

export function IsoCalendarBoard({
  events,
  todayIso,
}: {
  events: CalEvent[];
  todayIso: string;
}) {
  const [view, setView] = useState<"month" | "agenda">("month");

  // Open on the month of the earliest event (data is forward-looking), else today.
  const initial = useMemo(() => {
    const earliest = events.reduce<string | null>(
      (m, e) => (m === null || e.dueIso < m ? e.dueIso : m),
      null,
    );
    const [y, mo] = (earliest ?? todayIso).split("-").map(Number);
    return { y, mo: mo - 1 };
  }, [events, todayIso]);
  const [cur, setCur] = useState(initial);

  const byDay = useMemo(() => {
    const m = new Map<string, CalEvent[]>();
    for (const e of events) {
      const a = m.get(e.dueIso);
      if (a) a.push(e);
      else m.set(e.dueIso, [e]);
    }
    return m;
  }, [events]);

  const cells = useMemo(() => {
    const first = new Date(cur.y, cur.mo, 1);
    const offset = (first.getDay() + 6) % 7; // Mon = 0
    const daysInMonth = new Date(cur.y, cur.mo + 1, 0).getDate();
    const total = Math.ceil((offset + daysInMonth) / 7) * 7;
    return Array.from({ length: total }, (_, i) => {
      const d = new Date(cur.y, cur.mo, i - offset + 1);
      return {
        iso: localIso(d),
        day: d.getDate(),
        inMonth: d.getMonth() === cur.mo,
      };
    });
  }, [cur]);

  const upcoming = useMemo(
    () =>
      [...events]
        .filter((e) => e.dueIso >= todayIso)
        .sort((a, b) => a.dueIso.localeCompare(b.dueIso))
        .slice(0, 8),
    [events, todayIso],
  );

  const agendaGroups = useMemo(() => {
    const sorted = [...events].sort((a, b) => a.dueIso.localeCompare(b.dueIso));
    const groups: { key: string; label: string; items: CalEvent[] }[] = [];
    for (const e of sorted) {
      const [y, mo] = e.dueIso.split("-").map(Number);
      const key = `${y}-${mo}`;
      const last = groups[groups.length - 1];
      if (last && last.key === key) last.items.push(e);
      else groups.push({ key, label: `${MONTHS[mo - 1]} ${y}`, items: [e] });
    }
    return groups;
  }, [events]);

  const shift = (n: number) =>
    setCur((c) => {
      const d = new Date(c.y, c.mo + n, 1);
      return { y: d.getFullYear(), mo: d.getMonth() };
    });
  const goToday = () => {
    const [y, mo] = todayIso.split("-").map(Number);
    setCur({ y, mo: mo - 1 });
  };

  if (events.length === 0) {
    return (
      <div className="rounded-card border-border bg-card text-muted-foreground flex flex-col items-center gap-2 border p-12 text-center text-sm">
        <CalendarOff className="h-5 w-5 opacity-40" />
        No scheduled obligations or reviews yet.
      </div>
    );
  }

  return (
    <div>
      {/* Toolbar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => shift(-1)}
            className="border-border bg-card text-foreground hover:bg-surface-muted rounded-btn grid h-8 w-8 place-items-center border"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="min-w-[8.5rem] text-center text-[15px] font-semibold">
            {MONTHS[cur.mo]} {cur.y}
          </div>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => shift(1)}
            className="border-border bg-card text-foreground hover:bg-surface-muted rounded-btn grid h-8 w-8 place-items-center border"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={goToday}
            className="border-border bg-card text-foreground hover:bg-surface-muted rounded-btn border px-3 py-1.5 text-xs font-medium"
          >
            Today
          </button>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden items-center gap-3.5 sm:flex">
            <Legend tone="bg-danger" label="Overdue" />
            <Legend tone="bg-warning" label="Due" />
            <Legend tone="bg-primary" label="Upcoming" />
          </div>
          <div className="border-border rounded-btn inline-flex overflow-hidden border">
            <ToggleBtn
              active={view === "month"}
              onClick={() => setView("month")}
            >
              Month
            </ToggleBtn>
            <ToggleBtn
              active={view === "agenda"}
              onClick={() => setView("agenda")}
            >
              Agenda
            </ToggleBtn>
          </div>
        </div>
      </div>

      {view === "month" ? (
        <>
          <div className="mb-1.5 grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((d) => (
              <div
                key={d}
                className="text-text-tertiary pb-0.5 text-center text-[10.5px] font-semibold tracking-wide uppercase"
              >
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((c) => {
              const evs = byDay.get(c.iso) ?? [];
              const isToday = c.iso === todayIso;
              return (
                <div
                  key={c.iso}
                  className={`rounded-card flex min-h-[5.25rem] flex-col gap-1 border p-1.5 ${
                    c.inMonth
                      ? "border-border bg-card"
                      : "border-border/60 bg-surface-muted"
                  } ${isToday ? "ring-primary ring-2" : ""}`}
                >
                  <span
                    className={`text-[11px] font-medium ${
                      c.inMonth ? "" : "text-text-tertiary font-normal"
                    } ${isToday ? "text-primary" : ""}`}
                  >
                    {c.day}
                  </span>
                  {evs.slice(0, 2).map((e) => (
                    <span
                      key={e.id}
                      title={`${e.typeLabel}: ${e.title}`}
                      className={`flex items-center gap-1 truncate rounded px-1.5 py-0.5 text-[10px] ${CHIP[e.status]}`}
                    >
                      <span
                        className={`h-1 w-1 shrink-0 rounded-full ${DOT[e.status]}`}
                      />
                      <span className="truncate">{e.title}</span>
                    </span>
                  ))}
                  {evs.length > 2 && (
                    <span className="text-text-tertiary text-[10px]">
                      +{evs.length - 2} more
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {upcoming.length > 0 && (
            <div className="mt-6">
              <h2 className="mb-2 text-base font-bold">Upcoming</h2>
              <div className="rounded-card border-border bg-card divide-border divide-y border">
                {upcoming.map((e) => (
                  <AgendaRow key={e.id} e={e} />
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-col gap-5">
          {agendaGroups.map((g) => (
            <div key={g.key}>
              <h2 className="text-text-tertiary mb-2 text-xs font-bold tracking-wide uppercase">
                {g.label}
              </h2>
              <div className="rounded-card border-border bg-card divide-border divide-y border">
                {g.items.map((e) => (
                  <AgendaRow key={e.id} e={e} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Legend({ tone, label }: { tone: string; label: string }) {
  return (
    <span className="text-muted-foreground inline-flex items-center gap-1.5 text-[11px]">
      <span className={`h-2 w-2 rounded-full ${tone}`} />
      {label}
    </span>
  );
}

function ToggleBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-1.5 text-xs font-medium ${
        active
          ? "bg-primary text-primary-foreground"
          : "bg-card text-muted-foreground hover:bg-surface-muted"
      }`}
    >
      {children}
    </button>
  );
}

function AgendaRow({ e }: { e: CalEvent }) {
  const [y, mo, d] = e.dueIso.split("-").map(Number);
  return (
    <div className="flex flex-wrap items-center gap-2.5 px-4 py-2.5">
      <span className="text-muted-foreground w-14 text-xs tabular-nums">
        {MONTHS[mo - 1].slice(0, 3)} {d}
        <span className="sr-only"> {y}</span>
      </span>
      <span className="bg-surface-muted text-muted-foreground rounded-full px-2 py-0.5 text-[10.5px]">
        {e.typeLabel}
      </span>
      <span className="min-w-0 flex-1 text-[13px] font-medium">{e.title}</span>
      <span
        className={`rounded-full px-2 py-0.5 text-[10.5px] ${CHIP[e.status]}`}
      >
        {e.status}
      </span>
      {e.ownerRole && (
        <span className="text-muted-foreground text-xs">{e.ownerRole}</span>
      )}
    </div>
  );
}
