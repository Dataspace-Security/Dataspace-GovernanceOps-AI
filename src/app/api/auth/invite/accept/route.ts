import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { isPasswordBreached, passwordRule } from "@/lib/validation";
import { checkOtp } from "@/lib/otp";
import { recordInitialConsent } from "@/lib/consent";
import { writeAudit } from "@/lib/audit";
import { AUTH_AUDIT, requestMeta } from "@/lib/auth-events";

/**
 * Completes an admin invitation: after the invitee proves mailbox ownership
 * with the OTP, records their DPDP consent + terms acceptance and creates the
 * credential they will sign in with. Idempotent for the same OTP window.
 */
const schema = z.object({
  email: z.string().trim().email(),
  otp: z.string().length(6),
  name: z.string().trim().min(1, "Your name is required").max(120),
  password: passwordRule,
  consent: z.literal(true, {
    message: "You must accept the privacy notice to continue",
  }),
  termsAccepted: z.literal(true, {
    message: "You must accept the terms of service to continue",
  }),
});

const BCRYPT_ROUNDS = 12;

export async function POST(req: Request) {
  const limit = rateLimit(`invite-accept:${clientIp(req)}`, 5, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a moment." },
      { status: 429 },
    );
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 422 },
    );
  }
  const { otp, name, password } = parsed.data;
  const email = parsed.data.email.toLowerCase();

  if (await isPasswordBreached(password)) {
    return NextResponse.json(
      {
        error: "Validation failed",
        issues: {
          fieldErrors: {
            password: [
              "This password has appeared in a known data breach. Please choose a different one.",
            ],
          },
        },
      },
      { status: 422 },
    );
  }

  try {
    const check = await checkOtp(email, otp);
    if (!check.ok) {
      return NextResponse.json(
        {
          error:
            check.reason === "expired"
              ? "Code expired. Please request a new one."
              : "Invalid or expired code. Please try again.",
          issues: { fieldErrors: { otp: ["Invalid or expired code."] } },
        },
        { status: 422 },
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        orgId: true,
        role: true,
        accounts: { where: { password: { not: null } }, take: 1 },
      },
    });
    if (!user) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }
    if (user.accounts.length > 0) {
      return NextResponse.json(
        {
          error:
            "This account is already set up. Please sign in with your password.",
        },
        { status: 409 },
      );
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const now = new Date();
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          name,
          passwordHash,
          emailVerified: true,
          consentAt: now,
          termsAcceptedAt: now,
          failedLoginCount: 0,
          lockedUntil: null,
        },
      }),
      prisma.account.create({
        data: {
          userId: user.id,
          type: "credential",
          provider: "credential",
          providerAccountId: user.id,
          providerId: "credential",
          accountId: user.id,
          password: passwordHash,
        },
      }),
      prisma.verificationToken.delete({ where: { id: check.tokenId } }),
    ]);

    const consentResult = await recordInitialConsent(user.id);
    if (!consentResult.ok) {
      console.error("[AUTH:INVITE_ACCEPT] consent recording failed", {
        userId: user.id,
        reason: consentResult.reason,
      });
    }
    await writeAudit(
      user.id,
      AUTH_AUDIT.inviteAccepted,
      user.orgId ?? undefined,
      {
        ...requestMeta(req.headers),
        role: user.role,
      },
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[AUTH:INVITE_ACCEPT] failed", { email, err });
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
