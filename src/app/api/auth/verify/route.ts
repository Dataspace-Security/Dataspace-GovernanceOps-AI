import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { checkOtp } from "@/lib/otp";
import { writeAudit } from "@/lib/audit";
import { AUTH_AUDIT, requestMeta } from "@/lib/auth-events";

// ── GET: token-link verification (256-bit link tokens only) ───
// AUTHZ-02: a 6-digit value is a one-time code, not a link token; codes are
// now stored hashed and verified only through the POST path below, so this
// route must never be reachable with one.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  const locale = url.searchParams.get("locale") ?? "en";
  const base = process.env.NEXT_PUBLIC_APP_URL ?? url.origin;

  if (!token || /^\d{6}$/.test(token)) {
    return NextResponse.redirect(
      `${base}/${locale}/login${token ? "?verified=invalid" : ""}`,
    );
  }

  const limit = rateLimit(`verify:${clientIp(req)}`, 10, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a moment." },
      { status: 429 },
    );
  }

  const record = await prisma.verificationToken.findUnique({
    where: { token },
  });

  if (!record) {
    return NextResponse.redirect(`${base}/${locale}/login?verified=invalid`);
  }

  if (record.expires < new Date()) {
    await prisma.verificationToken.delete({ where: { token } });
    return NextResponse.redirect(`${base}/${locale}/login?verified=expired`);
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: record.identifier },
    select: { emailVerified: true },
  });

  if (existingUser?.emailVerified) {
    await prisma.verificationToken.delete({ where: { token } });
    return NextResponse.redirect(`${base}/${locale}/login?verified=success`);
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { email: record.identifier },
      data: { emailVerified: true },
    }),
    prisma.verificationToken.delete({ where: { token } }),
  ]);

  return NextResponse.redirect(`${base}/${locale}/login?verified=success`);
}

// ── POST: OTP verification ────────────────────────────────────
const otpSchema = z.object({
  email: z.string().email(),
  otp: z.string().length(6),
});

export async function POST(req: Request) {
  const parsed = otpSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const email = parsed.data.email.toLowerCase();
  const { otp } = parsed.data;

  const limit = rateLimit(`verify-otp:${clientIp(req)}`, 5, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a moment." },
      { status: 429 },
    );
  }
  // Per-address cap on top of the per-IP one (REL-02: the IP key is client
  // influenced; AUTHZ-02: a 6-digit code must not be brute-forceable).
  const emailLimit = rateLimit(`verify-otp-email:${email}`, 10, 60_000);
  if (!emailLimit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a moment." },
      { status: 429 },
    );
  }

  // AUTHZ-02: codes are stored hashed with a 5-attempt cap.
  const check = await checkOtp(email, otp);
  if (!check.ok) {
    const message =
      check.reason === "locked"
        ? "Too many incorrect codes. Please request a new one."
        : check.reason === "expired"
          ? "Code expired. Please request a new one."
          : "Invalid or expired code. Please try again.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
  const record = { id: check.tokenId, identifier: email, userId: check.userId };

  const user = await prisma.user.findUnique({
    where: { email: record.identifier },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { email: record.identifier },
      data: { emailVerified: true },
    }),
    prisma.verificationToken.delete({ where: { id: record.id } }),
  ]);
  await writeAudit(user.id, AUTH_AUDIT.emailVerified, undefined, {
    ...requestMeta(req.headers),
    method: "otp",
  });

  return NextResponse.json({ ok: true, verified: true });
}
