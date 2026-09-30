import "server-only";

import { prisma } from "@/lib/prisma";
import { sendEmail, verificationEmailOtp } from "@/lib/mail";

export const OTP_TTL_MS = 1000 * 60 * 60 * 24; // 24h
const OTP_DIGITS = 6;

/** Generate a crypto-backed 6-digit numeric OTP. */
export function generateOtp(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(buf[0]! % 10 ** OTP_DIGITS).padStart(OTP_DIGITS, "0");
}

/**
 * Issues a fresh OTP for an email: stores it, logs it for local development
 * and emails it (best-effort). Any previous codes for the address are
 * invalidated so only the latest one works.
 */
export async function issueOtp(email: string, userId: string): Promise<void> {
  const otp = generateOtp();
  console.log(`[AUTH:OTP] ${email} verification code: ${otp}`);

  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier: email } }),
    prisma.verificationToken.create({
      data: {
        identifier: email,
        token: otp,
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
  | { ok: false; reason: "invalid" | "expired" };

/** Validates an OTP without consuming it; callers delete the row on success. */
export async function checkOtp(email: string, otp: string): Promise<OtpCheck> {
  const record = await prisma.verificationToken.findFirst({
    where: { identifier: email, token: otp },
  });
  if (!record) return { ok: false, reason: "invalid" };
  if (record.expires < new Date()) {
    await prisma.verificationToken.delete({ where: { id: record.id } });
    return { ok: false, reason: "expired" };
  }
  return { ok: true, tokenId: record.id, userId: record.userId };
}
