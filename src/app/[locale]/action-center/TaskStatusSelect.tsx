"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { csrfHeaders } from "@/lib/csrf";

const STATUSES = [
  ["open", "Open"],
  ["in_progress", "In progress"],
  ["blocked", "Blocked"],
  ["closed", "Closed"],
] as const;

/**
 * Inline status control for a remediation task in the Action Center. Advances
 * the task (open → in_progress → blocked → closed) via the PATCH endpoint and
 * refreshes the list — closing a task removes it from the open view.
 */
export function TaskStatusSelect({
  id,
  status,
}: {
  id: string;
  status: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [busy, setBusy] = useState(false);

  async function change(next: string) {
    const prev = value;
    setValue(next);
    setBusy(true);
    try {
      const res = await fetch(`/api/action-center/task/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ status: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? "Failed");
      }
      toast.success(
        next === "closed"
          ? data.controlResolved
            ? "Task closed · control marked implemented"
            : "Task closed"
          : "Status updated",
      );
      router.refresh();
    } catch (err) {
      setValue(prev);
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <select
      aria-label="Task status"
      value={value}
      disabled={busy}
      onChange={(e) => change(e.target.value)}
      className="border-border bg-card rounded-md border px-2 py-1 text-xs font-medium capitalize disabled:opacity-50"
    >
      {STATUSES.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}
