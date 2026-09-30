import { z } from "zod";
import crypto from "node:crypto";

// ── Org-name reserved words (can't be registered as org names) ─────
const RESERVED_ORG_NAMES = new Set([
  "admin",
  "api",
  "app",
  "auth",
  "billing",
  "blog",
  "cdn",
  "chat",
  "console",
  "dashboard",
  "docs",
  "download",
  "email",
  "help",
  "home",
  "internal",
  "legal",
  "login",
  "mail",
  "manage",
  "marketing",
  "mobile",
  "monitor",
  "ops",
  "platform",
  "portal",
  "root",
  "security",
  "settings",
  "shop",
  "signin",
  "signup",
  "smtp",
  "static",
  "status",
  "store",
  "support",
  "system",
  "test",
  "tmp",
  "tools",
  "upload",
  "user",
  "users",
  "verify",
  "web",
  "www",
  // Brand names that should not be registerable
  "dataspace",
  "governanceops",
  "governance",
  "compliance",
  "sebi",
  "dpdp",
  "frameworks",
]);

// Basic profanity filter — blocked words that should never be org names.
// Keep list small and targeted; expand as needed.
const BLOCKED_WORDS = new Set([
  "fuck",
  "shit",
  "ass",
  "bitch",
  "cunt",
  "damn",
  "dick",
  "piss",
  "slut",
  "whore",
]);

/**
 * Validate an org name: must not be reserved, must not contain blocked words.
 * Returns an error string or null if valid.
 */
export function validateOrgName(name: string): string | null {
  const lower = name.toLowerCase().trim();
  if (RESERVED_ORG_NAMES.has(lower)) {
    return "This organisation name is reserved and cannot be used.";
  }
  // Check each word against the blocked list. Split on any non-alphanumeric
  // run so punctuation can't be used to sneak a blocked word past the filter
  // (e.g. "word." or "word!").
  const words = lower.split(/[^a-z0-9]+/).filter(Boolean);
  for (const w of words) {
    if (BLOCKED_WORDS.has(w)) {
      return "Organisation name contains inappropriate language.";
    }
  }
  return null;
}

/**
 * Check a password against the HaveIBeenPwned Pwned Passwords database
 * using k-anonymity (only the first 5 chars of the SHA-1 hash are sent).
 * Returns true if the password has appeared in a known breach.
 *
 * Falls back to `false` (allow) if the API is unreachable so that an
 * external outage never blocks legitimate signups.
 */
export async function isPasswordBreached(password: string): Promise<boolean> {
  const hash = crypto
    .createHash("sha1")
    .update(password)
    .digest("hex")
    .toUpperCase();
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);

  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "User-Agent": "Dataspace-GovernanceOps-AI-Signup" },
      // Short timeout so we fail-open on slow networks
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) return false;
    const text = await res.text();
    // Each line is "SUFFIX:COUNT"
    return text.split("\n").some((line) => line.startsWith(suffix));
  } catch (e) {
    // Fail-open: if HIBP is unreachable, allow the signup rather than
    // blocking all users due to an external dependency outage — but log it
    // so a silent breach-check outage is visible in monitoring.
    console.warn(
      "[SIGNUP] HIBP breach check unavailable, allowing password:",
      e instanceof Error ? e.message : e,
    );
    return false;
  }
}

// ── Schemas ──────────────────────────────────────────────────────

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const passwordRule = z
  .string()
  .min(8, "Password must be at least 8 characters");

// Signup is organisation-only: every workspace feature is org-scoped, so a
// user without an org would land in a dead end. (Individual accounts were a
// leftover from the removed Academy product.)
export const signupSchema = z.object({
  name: z.string().trim().min(1, "Your name is required"),
  email: z.string().email(),
  password: passwordRule,
  orgName: z.string().trim().min(1, "Organisation name is required"),
  phone: z.string().trim().min(7, "Mobile number is required").max(20),
  consent: z.literal(true, {
    message: "You must accept the privacy notice to continue",
  }),
  termsAccepted: z.literal(true, {
    message: "You must accept the terms of service to continue",
  }),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
