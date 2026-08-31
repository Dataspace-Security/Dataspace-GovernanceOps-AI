"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  fetchLoggerEvents,
  getLoggerFilters,
  setLoggerFilters,
  coerceType,
  type LoggerEvent,
  type LoggerEventType,
} from "@/hooks/use-logger-events";

const TYPE_LABELS: Record<LoggerEventType, string> = {
  audit: "Audit",
  dsr: "DSR",
  incident: "Incident",
  dpia: "DPIA",
  consent: "Consent",
  retention: "Retention",
};

const TYPE_COLORS: Record<LoggerEventType, string> = {
  audit: "bg-blue-100 text-blue-800",
  dsr: "bg-green-100 text-green-800",
  incident: "bg-red-100 text-red-800",
  dpia: "bg-yellow-100 text-yellow-800",
  consent: "bg-purple-100 text-purple-800",
  retention: "bg-gray-100 text-gray-800",
};

const PAGE_SIZE = 50;

export function LoggerEventsViewer({
  initialType,
  initialSearch,
  initialPage,
}: {
  initialType?: string;
  initialSearch?: string;
  initialPage: number;
}) {
  const searchParams = useSearchParams();
  const [events, setEvents] = useState<LoggerEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState(() =>
    getLoggerFilters({
      type: initialType ? coerceType(initialType) : undefined,
      search: initialSearch,
      page: initialPage,
    }),
  );
  const [selectedEvent, setSelectedEvent] = useState<LoggerEvent | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentPage = useMemo(
    () =>
      Math.floor(
        (events.length > 0 ? (filters.page - 1) * PAGE_SIZE : 0) / PAGE_SIZE,
      ) + 1,
    [events.length, filters.page],
  );
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const load = useCallback(async (f: typeof filters) => {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchLoggerEvents(f, ctrl.signal);
      setEvents(result.events);
      setTotal(result.total);
    } catch (e: unknown) {
      if ((e as Error).name !== "AbortError") {
        setError(e instanceof Error ? e.message : "Failed to load events");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load(filters);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [filters, load]);

  const handleSearch = (value: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setFilters((f) => ({ ...f, search: value, page: 1 }));
      setLoggerFilters({ search: value, page: 1 });
    }, 300);
  };

  const handleTypeChange = (type: LoggerEventType | "") => {
    setFilters((f) => ({ ...f, type: type || undefined, page: 1 }));
    setLoggerFilters({ type: type || undefined, page: 1 });
  };

  const goToPage = (page: number) => {
    const p = Math.max(1, Math.min(page, totalPages));
    setFilters((f) => ({ ...f, page: p }));
    setLoggerFilters({ page: p });
  };

  const renderAction = (event: LoggerEvent) => {
    if (event.type === "audit") {
      return <span className="font-mono text-xs">{event.action}</span>;
    }
    return <span className="font-medium">{event.action}</span>;
  };

  const renderNote = (event: LoggerEvent) => {
    if (!event.note) return <span className="text-muted">—</span>;
    const text =
      event.note.length > 120 ? event.note.slice(0, 120) + "…" : event.note;
    return <span className="text-muted text-xs">{text}</span>;
  };

  return (
    <div className="space-y-4">
      <Filters
        search={filters.search}
        type={filters.type}
        total={total}
        onSearch={handleSearch}
        onTypeChange={handleTypeChange}
      />

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="rounded-lg border">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="bg-muted/50 border-b">
              <th className="px-4 py-3 text-left font-medium">Time</th>
              <th className="px-4 py-3 text-left font-medium">Type</th>
              <th className="px-4 py-3 text-left font-medium">Action</th>
              <th className="px-4 py-3 text-left font-medium">Note</th>
            </tr>
          </thead>
          <tbody>
            {loading && events.length === 0 ? (
              <tr>
                <td colSpan={4} className="text-muted px-4 py-12 text-center">
                  Loading…
                </td>
              </tr>
            ) : events.length === 0 ? (
              <tr>
                <td colSpan={4} className="text-muted px-4 py-12 text-center">
                  No events match the current filters.
                </td>
              </tr>
            ) : (
              events.map((event) => (
                <tr
                  key={event.id}
                  onClick={() => setSelectedEvent(event)}
                  className="hover:bg-muted/30 cursor-pointer border-b last:border-b-0"
                >
                  <td className="px-4 py-3 text-xs whitespace-nowrap">
                    {formatDate(event.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${TYPE_COLORS[event.type]}`}
                    >
                      {TYPE_LABELS[event.type]}
                    </span>
                  </td>
                  <td className="px-4 py-3">{renderAction(event)}</td>
                  <td className="px-4 py-3">{renderNote(event)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={goToPage}
      />

      {selectedEvent && (
        <DetailModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
        />
      )}
    </div>
  );
}

function Filters({
  search,
  type,
  total,
  onSearch,
  onTypeChange,
}: {
  search: string;
  type: LoggerEventType | undefined;
  total: number;
  onSearch: (v: string) => void;
  onTypeChange: (t: LoggerEventType | "") => void;
}) {
  return (
    <div className="bg-card flex flex-wrap items-center gap-3 rounded-lg border p-4">
      <label className="text-sm font-medium">Type</label>
      <select
        value={type ?? ""}
        onChange={(e) => onTypeChange(e.target.value as LoggerEventType | "")}
        className="bg-background rounded-md border px-3 py-1.5 text-sm"
      >
        <option value="">All</option>
        {Object.entries(TYPE_LABELS).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>

      <input
        type="text"
        placeholder="Search actions…"
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        className="bg-background min-w-[200px] flex-1 rounded-md border px-3 py-1.5 text-sm"
      />

      <span className="text-muted text-sm">{total} events</span>
    </div>
  );
}

function Pagination({
  currentPage,
  totalPages,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (p: number) => void;
}) {
  if (totalPages <= 1) return null;
  const pages: (number | "...")[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (currentPage > 3) pages.push("...");
    for (
      let i = Math.max(2, currentPage - 1);
      i <= Math.min(totalPages - 1, currentPage + 1);
      i++
    ) {
      pages.push(i);
    }
    if (currentPage < totalPages - 2) pages.push("...");
    pages.push(totalPages);
  }
  return (
    <div className="flex items-center justify-center gap-1">
      <button
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage <= 1}
        className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-40"
      >
        Prev
      </button>
      {pages.map((p, i) =>
        p === "..." ? (
          <span key={`e${i}`} className="text-muted px-2">
            …
          </span>
        ) : (
          <button
            key={p}
            onClick={() => onPageChange(p)}
            className={`rounded-md px-3 py-1.5 text-sm ${
              p === currentPage
                ? "bg-primary text-primary-foreground"
                : "hover:bg-muted border"
            }`}
          >
            {p}
          </button>
        ),
      )}
      <button
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage >= totalPages}
        className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-40"
      >
        Next
      </button>
    </div>
  );
}

function DetailModal({
  event,
  onClose,
}: {
  event: LoggerEvent;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={onClose}
    >
      <div
        className="bg-card max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-lg border p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">Event Detail</h3>
          <button
            onClick={onClose}
            className="text-muted hover:text-foreground text-xl leading-none"
          >
            ×
          </button>
        </div>
        <div className="space-y-3">
          <Row label="ID" value={event.id} mono />
          <Row label="Type" value={TYPE_LABELS[event.type]} />
          <Row label="Action" value={event.action} mono />
          <Row label="Note" value={event.note ?? "—"} />
          <Row label="Actor" value={event.actorId ?? "—"} mono />
          <Row label="Parent" value={event.parentId} mono />
          <Row
            label="Timestamp"
            value={new Date(event.createdAt).toISOString()}
            mono
          />
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex gap-4 text-sm">
      <span className="text-muted w-24 shrink-0">{label}</span>
      <span className={mono ? "font-mono break-all" : ""}>{value}</span>
    </div>
  );
}

function formatDate(date: Date | string) {
  const d = new Date(date);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
