import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendEmail, verificationEmailOtp } from "@/lib/mail";
import { rateLimit, clientIp } from "@/lib/rateLimit";

const schema = z.object({ email: z.string().email() });
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24;

function generateOtp(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(buf[0]! % 1_000_000).padStart(6, "0");
}

export async function POST(req: Request) {
  const limit = rateLimit(`resend:${clientIp(req)}`, 3, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a minute." },
      { status: 429 },
    );
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email" }, { status: 422 });
  }
  const email = parsed.data.email.toLowerCase();

  const user = await prisma.user.findUnique({ where: { email } });
  // Only (re)send for a real, still-unverified account.
  if (user && !user.emailVerified) {
    const otp = generateOtp();
    console.log(`[AUTH:OTP] ${email} verification code: ${otp}`);

    await prisma.$transaction(async (tx) => {
      await tx.verificationToken.deleteMany({ where: { identifier: email } });
      await tx.verificationToken.create({
        data: {
          identifier: email,
          token: otp,
          userId: user.id,
          expires: new Date(Date.now() + TOKEN_TTL_MS),
        },
      });
    });
    const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const { subject, html } = verificationEmailOtp(otp, base);
    await sendEmail({ to: email, subject, html }).catch(() => null);
  }

  return NextResponse.json({ ok: true });
}
