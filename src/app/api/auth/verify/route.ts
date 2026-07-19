import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  const locale = url.searchParams.get("locale") ?? "en";
  const base = process.env.NEXT_PUBLIC_APP_URL ?? url.origin;

  if (!token) {
    return NextResponse.redirect(`${base}/${locale}/login?verified=invalid`);
  }

  // Rate limit verification attempts to slow brute-force / enumeration.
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
    // Token doesn't exist — either never valid or already consumed.
    return NextResponse.redirect(`${base}/${locale}/login?verified=invalid`);
  }

  if (record.expires < new Date()) {
    // Expired — clean up and redirect.
    await prisma.verificationToken.delete({ where: { token } });
    return NextResponse.redirect(`${base}/${locale}/login?verified=expired`);
  }

  // If the user is already verified, this is a re-click — still success.
  const existingUser = await prisma.user.findUnique({
    where: { email: record.identifier },
    select: { emailVerified: true },
  });

  if (existingUser?.emailVerified) {
    await prisma.verificationToken.delete({ where: { token } });
    return NextResponse.redirect(`${base}/${locale}/login?verified=success`);
  }

  // Atomic: mark verified AND delete the token.
  await prisma.$transaction([
    prisma.user.update({
      where: { email: record.identifier },
      data: { emailVerified: new Date() },
    }),
    prisma.verificationToken.delete({ where: { token } }),
  ]);

  return NextResponse.redirect(`${base}/${locale}/login?verified=success`);
}