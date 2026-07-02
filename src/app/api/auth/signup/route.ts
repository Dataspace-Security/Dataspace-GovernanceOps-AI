import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signupSchema } from "@/lib/validation";
import { emailEnabled, sendEmail, verificationEmail } from "@/lib/mail";
import { recordInitialConsent } from "@/lib/consent";
import { rateLimit, clientIp } from "@/lib/rateLimit";

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24; // 24h

export async function POST(req: Request) {
  const limit = rateLimit(`signup:${clientIp(req)}`, 5, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Please try again shortly." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 422 },
    );
  }
  const data = parsed.data;
  const email = data.email.toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists" },
      { status: 409 },
    );
  }

  const passwordHash = await bcrypt.hash(data.password, 12);
  // In dev (no email provider) auto-verify so the flow is testable.
  const autoVerify = !emailEnabled;

  const user = await prisma.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: { name: data.orgName, billingEmail: email },
    });

    return tx.user.create({
      data: {
        name: data.name,
        email,
        passwordHash,
        role: "ADMIN", // first user of a new org becomes its Admin
        orgId: org.id,
        consentAt: new Date(),
        emailVerified: autoVerify ? new Date() : null,
      },
    });
  });

  // Record the initial DPDP consent (required purposes) in the consent ledger.
  await recordInitialConsent(user.id).catch(() => null);

  if (!autoVerify) {
    const token = randomBytes(32).toString("hex");
    await prisma.verificationToken.create({
      data: {
        identifier: email,
        token,
        userId: user.id,
        expires: new Date(Date.now() + TOKEN_TTL_MS),
      },
    });
    const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const link = `${base}/api/auth/verify?token=${token}`;
    const { subject, html } = verificationEmail(link);
    // Best-effort: the account exists either way and /api/auth/resend-verification
    // provides recovery — a mail outage must not fail the signup.
    await sendEmail({ to: email, subject, html }).catch((e) =>
      console.error("signup verification email failed", e),
    );
  }

  return NextResponse.json({
    ok: true,
    verified: autoVerify,
    role: user.role,
  });
}
