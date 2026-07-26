import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendEmail, verificationEmail } from "@/lib/mail";
import { rateLimit, clientIp } from "@/lib/rateLimit";

const schema = z.object({ email: z.string().email() });
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24;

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
  // Only (re)send for a real, still-unverified account. Always return ok so we
  // don't reveal whether an email is registered.
  if (user && !user.emailVerified) {
    const token = randomBytes(32).toString("hex");
    await prisma.$transaction(async (tx) => {
      await tx.verificationToken.deleteMany({ where: { identifier: email } });
      await tx.verificationToken.create({
        data: {
          identifier: email,
          token,
          userId: user.id,
          expires: new Date(Date.now() + TOKEN_TTL_MS),
        },
      });
    });
    const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const { subject, html } = verificationEmail(
      `${base}/api/auth/verify?token=${token}`,
    );
    await sendEmail({ to: email, subject, html }).catch(() => null);
  }

  return NextResponse.json({ ok: true });
}
