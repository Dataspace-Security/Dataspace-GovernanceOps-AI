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
 *
 * AUTHZ-02: both factors are required — the 6-digit code AND the 256-bit
 * invite link token minted with the invitation. Issuing is restricted to
 * invited accounts, the code is capped at 5 attempts, and limits apply per
 * email in addition to per IP. The breach-password lookup only runs after
 * the code and token check out, so each guess no longer triggers an outbound
 * request.
 */
const schema = z.object({
  email: z.string().trim().email(),
  otp: z.string().length(6),
  token: z.string().min(8),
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
  const { otp, token, name, password } = parsed.data;
  const email = parsed.data.email.toLowerCase();

  // Per-address throttle on top of the per-IP one (see invite/otp).
  const emailLimit = rateLimit(`invite-accept-email:${email}`, 10, 60_000);
  if (!emailLimit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a moment." },
      { status: 429 },
    );
  }

  try {
    // 1) The code — with its 5-attempt cap (invalidated after 5 misses).
    const check = await checkOtp(email, otp);
    if (!check.ok) {
      const message =
        check.reason === "locked"
          ? "Too many incorrect codes. Please request a new one."
          : check.reason === "expired"
            ? "Code expired. Please request a new one."
            : "Invalid or expired code. Please try again.";
      return NextResponse.json(
        { error: message, issues: { fieldErrors: { otp: [message] } } },
        { status: 422 },
      );
    }

    // 2) The 256-bit invite link token, bound to the same account, unexpired.
    //    Requiring both the code and the token means a leaked/guessed code
    //    alone cannot set a password on someone's account.
    const invite = await prisma.verificationToken.findUnique({
      where: { token },
      select: { userId: true, expires: true },
    });
    if (
      !invite ||
      invite.userId !== check.userId ||
      invite.expires < new Date()
    ) {
      // Wrong/expired token: do not consume the code path silently — clear
      // the just-checked code so the pair must be re-issued together.
      await prisma.verificationToken.delete({ where: { id: check.tokenId } });
      return NextResponse.json(
        {
          error:
            "Invitation not recognised or expired. Please use the link from your invitation email.",
        },
        { status: 409 },
      );
    }

    // 3) Only now validate the chosen password (external breach lookup).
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
