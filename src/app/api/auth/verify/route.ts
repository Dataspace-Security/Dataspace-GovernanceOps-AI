import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { writeAudit } from "@/lib/audit";
import { AUTH_AUDIT, requestMeta } from "@/lib/auth-events";

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24;

// ── GET: token-link verification (backward compat) ────────────
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  const locale = url.searchParams.get("locale") ?? "en";
  const base = process.env.NEXT_PUBLIC_APP_URL ?? url.origin;

  if (!token) {
    return NextResponse.redirect(`${base}/${locale}/verify-email`);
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
  const { email, otp } = parsed.data;

  const limit = rateLimit(`verify-otp:${clientIp(req)}`, 5, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a moment." },
      { status: 429 },
    );
  }

  const record = await prisma.verificationToken.findFirst({
    where: { identifier: email.toLowerCase(), token: otp },
  });

  if (!record) {
    return NextResponse.json(
      { error: "Invalid or expired code. Please try again." },
      { status: 422 },
    );
  }

  if (record.expires < new Date()) {
    await prisma.verificationToken.delete({ where: { id: record.id } });
    return NextResponse.json(
      { error: "Code expired. Please request a new one." },
      { status: 422 },
    );
  }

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
