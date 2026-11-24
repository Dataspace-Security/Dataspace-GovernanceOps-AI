import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { sendEmail, verificationEmailOtp } from "@/lib/mail";

/**
 * AUTHZ-02 (docs/review/2026-11-22): OTPs were 6-digit codes stored in
 * plaintext, valid for 24 h, with no attempt limit — brute-forceable into a
 * full account takeover. Hardened: 10-minute lifetime, codes stored only as
 * salted SHA-256 hashes, and a 5-attempt cap that invalidates the code.
 * AUTHZ-05: the code is never written to application logs.
 */

export const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const OTP_MAX_ATTEMPTS = 5;
const OTP_DIGITS = 6;

/** Marker prefix so OTP rows are distinguishable from 256-bit link tokens in
 *  the shared `verification` table (Better Auth writes its own rows there too). */
export const OTP_TOKEN_PREFIX = "sha256:";

/** True when a stored token was written by this module (hashed OTP). */
export function isStoredOtp(token: string): boolean {
  return token.startsWith(OTP_TOKEN_PREFIX);
}

/** Generate a crypto-backed 6-digit numeric OTP. */
export function generateOtp(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(buf[0]! % 10 ** OTP_DIGITS).padStart(OTP_DIGITS, "0");
}

/**
 * The value that goes into the database for a code: a per-code random salt
 * mixed into a SHA-256 hash. The plaintext never touches storage, and two
 * stores of the same code differ.
 */
export function hashOtp(otp: string): string {
  const salt = randomBytes(16).toString("hex");
  const digest = createHash("sha256").update(`${salt}:${otp}`).digest("hex");
  return `${OTP_TOKEN_PREFIX}${salt}:${digest}`;
}

/**
 * Constant-time check of a candidate code against a stored hash. Un-hashed
 * (legacy or foreign) values never verify.
 */
export function verifyStoredOtp(stored: string, candidate: string): boolean {
  if (!isStoredOtp(stored)) return false;
  const [, salt, expected] = stored.split(":");
  if (!salt || !expected) return false;
  const actual = createHash("sha256")
    .update(`${salt}:${candidate}`)
    .digest("hex");
  return (
    actual.length === expected.length &&
    timingSafeEqual(Buffer.from(actual), Buffer.from(expected))
  );
}

/**
 * Issues a fresh OTP for an email: stores the hash and emails the code
 * (best-effort). Only previous *OTP* rows for the address are invalidated —
 * 256-bit invite link tokens in the same table are left intact.
 *
 * The code is delivered in the email body and nowhere else; it is never
 * logged (AUTHZ-05). In local development `sendEmail`'s console fallback
 * already surfaces the email body when no mail provider is configured.
 */
export async function issueOtp(email: string, userId: string): Promise<void> {
  const otp = generateOtp();
  const token = hashOtp(otp);

  await prisma.$transaction([
    prisma.verificationToken.deleteMany({
      where: { identifier: email, token: { startsWith: OTP_TOKEN_PREFIX } },
    }),
    prisma.verificationToken.create({
      data: {
        identifier: email,
        token,
        userId,
        expires: new Date(Date.now() + OTP_TTL_MS),
      },
    }),
  ]);

  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const { subject, html } = verificationEmailOtp(otp, base);
  await sendEmail({ to: email, subject, html }).catch((e) =>
    console.error("[AUTH:OTP] email failed", { email, e }),
  );
}

export type OtpCheck =
  | { ok: true; tokenId: string; userId: string | null }
  | { ok: false; reason: "invalid" | "expired" | "locked" };

/**
 * Validates an OTP against the stored hash, consuming the attempt budget:
 * every miss increments `attempts`, and the code is invalidated after
 * `OTP_MAX_ATTEMPTS` failures so a 6-digit code can't be brute-forced.
 */
export async function checkOtp(email: string, otp: string): Promise<OtpCheck> {
  // Match only hashed-OTP rows (prefixed). The same identifier also holds the
  // 256-bit invite link token and Better Auth's `<type>-otp-<email>` rows,
  // which must not be treated as guessable codes.
  const record = await prisma.verificationToken.findFirst({
    where: {
      identifier: email,
      token: { startsWith: OTP_TOKEN_PREFIX },
    },
    orderBy: { expires: "desc" },
    take: 1,
  });

  // No OTP row (or only a link token) for this address.
  if (!record) return { ok: false, reason: "invalid" };

  const now = new Date();
  if (record.expires < now) {
    await prisma.verificationToken.delete({ where: { id: record.id } });
    return { ok: false, reason: "expired" };
  }
  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    await prisma.verificationToken.delete({ where: { id: record.id } });
    return { ok: false, reason: "locked" };
  }

  if (verifyStoredOtp(record.token, otp)) {
    return { ok: true, tokenId: record.id, userId: record.userId };
  }

  await prisma.verificationToken.update({
    where: { id: record.id },
    data: { attempts: record.attempts + 1 },
  });
  return { ok: false, reason: "invalid" };
}
