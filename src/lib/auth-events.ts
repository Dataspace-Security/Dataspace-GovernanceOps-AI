import "server-only";

import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";

/**
 * Login-attempt governance: audit trail + temporary account lockout.
 *
 * Lockout is per account (not per IP) so a credential-stuffing run against one
 * user is stopped regardless of source. The counters live on the User row
 * (`failedLoginCount`, `lockedUntil`).
 */
export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;

export const AUTH_AUDIT = {
  login: "auth.login",
  loginFailed: "auth.login_failed",
  locked: "auth.account_locked",
  signup: "auth.signup",
  emailVerified: "auth.email_verified",
  onboarding: "auth.onboarding_completed",
  inviteAccepted: "auth.invite_accepted",
  passwordReset: "auth.password_reset",
  passwordSet: "auth.password_set",
} as const;

/** Audit metadata; index-signature typed so it is a valid Prisma JSON value. */
export type RequestMeta = { [key: string]: string | number | boolean | null };

/** Minutes remaining on an active lock, or 0 when the account is usable. */
export async function lockRemainingMinutes(email: string): Promise<number> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { lockedUntil: true },
  });
  if (!user?.lockedUntil) return 0;
  const ms = user.lockedUntil.getTime() - Date.now();
  return ms > 0 ? Math.ceil(ms / 60_000) : 0;
}

/** Bumps the failure counter and locks the account at the threshold. */
export async function recordLoginFailure(
  email: string,
  meta: RequestMeta,
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, failedLoginCount: true },
  });
  // Unknown email: nothing to count, but still worth an audit line.
  if (!user) {
    await writeAudit(null, AUTH_AUDIT.loginFailed, email, {
      ...meta,
      reason: "unknown_email",
    });
    return;
  }

  const failedLoginCount = user.failedLoginCount + 1;
  const lock = failedLoginCount >= MAX_FAILED_LOGINS;
  await prisma.user.update({
    where: { id: user.id },
    data: {
      failedLoginCount: lock ? 0 : failedLoginCount,
      lockedUntil: lock
        ? new Date(Date.now() + LOCKOUT_MINUTES * 60_000)
        : undefined,
    },
  });
  await writeAudit(user.id, AUTH_AUDIT.loginFailed, email, {
    ...meta,
    attempt: failedLoginCount,
  });
  if (lock) {
    await writeAudit(user.id, AUTH_AUDIT.locked, email, {
      ...meta,
      minutes: LOCKOUT_MINUTES,
    });
  }
}

/** Clears the failure counter after a successful sign-in. */
export async function recordLoginSuccess(
  userId: string,
  meta: RequestMeta & { method: "password" | "oauth" | "session" },
): Promise<void> {
  await prisma.user.updateMany({
    where: {
      id: userId,
      OR: [{ failedLoginCount: { gt: 0 } }, { lockedUntil: { not: null } }],
    },
    data: { failedLoginCount: 0, lockedUntil: null },
  });
  await writeAudit(userId, AUTH_AUDIT.login, undefined, meta);
}

/** Pulls IP / user-agent off a request for audit metadata. */
export function requestMeta(headers: Headers | undefined | null): RequestMeta {
  if (!headers) return { ip: null, userAgent: null };
  const forwarded = headers.get("x-forwarded-for");
  return {
    ip: forwarded?.split(",")[0]?.trim() || headers.get("x-real-ip") || null,
    userAgent: headers.get("user-agent"),
  };
}

/** A completed reset proves mailbox ownership: clear any lock and audit it. */
export async function recordPasswordReset(
  email: string,
  meta: RequestMeta,
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (!user) return;
  await prisma.user.update({
    where: { id: user.id },
    data: { failedLoginCount: 0, lockedUntil: null },
  });
  await writeAudit(user.id, AUTH_AUDIT.passwordReset, email, meta);
}
