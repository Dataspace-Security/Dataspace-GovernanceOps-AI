"use client";

export type LoggerEventType =
  "audit" | "dsr" | "incident" | "dpia" | "consent" | "retention";

export interface LoggerEvent {
  id: string;
  type: LoggerEventType;
  action: string;
  note: string | null;
  actorId: string | null;
  createdAt: string | Date;
  orgId?: string;
  parentId: string;
}

export interface LoggerFilters {
  type?: LoggerEventType;
  search: string;
  page: number;
}

const TYPE_VALUES: LoggerEventType[] = [
  "audit",
  "dsr",
  "incident",
  "dpia",
  "consent",
  "retention",
];

export function coerceType(raw: unknown): LoggerEventType | undefined {
  if (typeof raw !== "string") return undefined;
  return TYPE_VALUES.includes(raw as LoggerEventType)
    ? (raw as LoggerEventType)
    : undefined;
}

const DEFAULT_FILTERS: LoggerFilters = {
  type: undefined,
  search: "",
  page: 1,
};

const URL_PARAMS: Array<keyof LoggerFilters> = ["type", "search", "page"];

export function getLoggerFilters(
  overrides: Partial<LoggerFilters> = {},
): LoggerFilters {
  if (typeof window === "undefined") {
    return { ...DEFAULT_FILTERS, ...overrides };
  }
  const params = new URLSearchParams(window.location.search);
  const result: LoggerFilters = { ...DEFAULT_FILTERS };
  for (const key of URL_PARAMS) {
    if (key === "page") {
      const raw = params.get("page");
      if (raw) {
        const n = Number(raw);
        if (Number.isFinite(n) && n > 0) result.page = n;
      }
    } else if (key === "type") {
      const raw = params.get("type");
      result.type = coerceType(raw);
    } else if (key === "search") {
      result.search = params.get("search") ?? "";
    }
  }
  return { ...result, ...overrides };
}

export function setLoggerFilters(updates: Partial<LoggerFilters>) {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  for (const key of URL_PARAMS) {
    if (!(key in updates)) continue;
    const value = updates[key];
    if (value === undefined || value === null || value === "" || value === 1) {
      params.delete(key);
    } else if (key === "page") {
      params.set(key, String(value));
    } else {
      params.set(key, String(value));
    }
  }
  const next = params.toString();
  const url = `${window.location.pathname}${next ? "?" + next : ""}`;
  window.history.replaceState({}, "", url);
}

export async function fetchLoggerEvents(
  filters: LoggerFilters,
  signal?: AbortSignal,
): Promise<{ events: LoggerEvent[]; total: number }> {
  const params = new URLSearchParams();
  if (filters.type) params.set("type", filters.type);
  if (filters.search) params.set("search", filters.search);
  params.set("page", String(filters.page));
  params.set("limit", "50");

  const res = await fetch(`/api/admin/logger/events?${params}`, {
    signal,
    cache: "no-store",
  });

  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body.error) msg = body.error;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  return res.json();
}
