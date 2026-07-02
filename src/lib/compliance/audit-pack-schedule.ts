/**
 * Audit-pack schedule logic (Sprint 38). Pure + deterministic — decides when the
 * cron route should email an org its pack. Cadence is a simple day-threshold on
 * lastRunAt (not calendar-aligned), which is predictable and easy to test.
 */

export type Cadence = "weekly" | "monthly";

export type ScheduleState = {
  enabled: boolean;
  cadence: string;
  recipients: string[];
  lastRunAt?: Date | null;
};

/** Pure: how many days between sends for a cadence. */
export function cadenceDays(cadence: string): number {
  return cadence === "weekly" ? 7 : 30;
}

/**
 * Pure: should this schedule send now? Enabled, has recipients, and either has
 * never run or the cadence window has elapsed since the last run.
 */
export function isScheduleDue(
  s: ScheduleState | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!s || !s.enabled || s.recipients.length === 0) return false;
  if (!s.lastRunAt) return true;
  const elapsedDays = (now.getTime() - s.lastRunAt.getTime()) / 86_400_000;
  return elapsedDays >= cadenceDays(s.cadence);
}

/** Pure: a human label for the next scheduled send. */
export function nextRunLabel(
  s: ScheduleState | null | undefined,
  now: Date = new Date(),
): string {
  if (!s || !s.enabled) return "Not scheduled";
  if (s.recipients.length === 0) return "Add recipients to schedule";
  if (isScheduleDue(s, now)) return "Due on next run";
  const next = new Date(
    s.lastRunAt!.getTime() + cadenceDays(s.cadence) * 86_400_000,
  );
  return `Next send ${next.toISOString().slice(0, 10)}`;
}
