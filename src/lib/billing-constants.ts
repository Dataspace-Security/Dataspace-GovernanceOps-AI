/**
 * Shared billing constants used across billing routes and libraries.
 */

/** Trial length in whole days (shown in UI copy). */
export const TRIAL_DURATION_DAYS = 7;

/** Standard trial duration in milliseconds (7 days). */
export const TRIAL_DURATION_MS = TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000;

/**
 * Cap an oversized trialEndsAt so remaining time never exceeds the current
 * 7-day policy (fixes trials started when the product still offered 15 days).
 */
export function clampTrialEndsAt(
  trialEndsAt: Date,
  now: Date = new Date(),
): Date {
  const maxEnd = new Date(now.getTime() + TRIAL_DURATION_MS);
  return trialEndsAt.getTime() > maxEnd.getTime() ? maxEnd : trialEndsAt;
}
