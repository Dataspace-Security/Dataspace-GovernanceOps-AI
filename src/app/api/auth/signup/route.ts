import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  signupSchema,
  validateOrgName,
  isPasswordBreached,
} from "@/lib/validation";
import { emailEnabled, sendEmail, verificationEmailOtp } from "@/lib/mail";
import { recordInitialConsent } from "@/lib/consent";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { generateCsrfToken, setCsrfCookie } from "@/lib/csrf";

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24; // 24h

/** Generate a 6-digit numeric OTP. */
function generateOtp(): string {
  // crypto-backed, not Math.random
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(buf[0]! % 1_000_000).padStart(6, "0");
}

export async function POST(req: Request) {
  try {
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

  // Org-name validation: reject reserved/brand names and inappropriate language.
  const orgNameError = validateOrgName(data.orgName);
  if (orgNameError) {
    return NextResponse.json(
      {
        error: "Validation failed",
        issues: { fieldErrors: { orgName: [orgNameError] } },
      },
      { status: 422 },
    );
  }

  // Reject passwords known to appear in public breach corpora (HaveIBeenPwned
  // k-anonymity). Fail-open inside isPasswordBreached so an HIBP outage never
  // blocks legitimate signups.
  if (await isPasswordBreached(data.password)) {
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

  // Already-registered path: guide the user to login instead of silently
  // returning ok. We signal `existing: true` (without leaking password/role
  // details) so the client can redirect to /login with a friendly hint.
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ ok: true, existing: true });
  }

  const passwordHash = await bcrypt.hash(data.password, 12);
  // In dev (no email provider) auto-verify so the flow is testable.
  const autoVerify = !emailEnabled;

  const user = await prisma.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: {
        name: data.orgName,
        billingEmail: email,
        billingPhone: data.phone,
      },
    });

    // New orgs start on Free — no automatic trial. Users can upgrade or start
    // a 7-day Pro trial from /billing when they're ready.
    const starterPlan = await tx.plan.findUnique({
      where: { key: "free" },
    });
    await tx.subscription.create({
      data: {
        orgId: org.id,
        planKey: "free",
        status: "active",
        billingCycle: "monthly",
        seatsUsed: starterPlan?.seatLimit ?? 2,
      },
    });

    return tx.user.create({
      data: {
        name: data.name,
        email,
        passwordHash,
        role: "ADMIN", // first user of a new org becomes its Admin
        orgId: org.id,
        consentAt: new Date(),
        termsAcceptedAt: new Date(),
        emailVerified: autoVerify,
      },
      select: { id: true, name: true, email: true, role: true, orgId: true },
    });
  });

  // Also create a Better Auth credential account so authClient.signIn.email()
  // can find the user by email + password. The credential provider uses
  // providerId="credential" and the user ID as the account identifier.
  await prisma.account.create({
    data: {
      userId: user.id,
      type: "credential",
      provider: "credential",
      providerAccountId: user.id,
      // Better Auth 1.x sign-in looks for account.providerId === "credential"
      // and account.accountId === user.id — these are DIFFERENT columns from
      // provider / providerAccountId, so we must populate both pairs.
      providerId: "credential",
      accountId: user.id,
      password: passwordHash,
    },
  });

  // Record the initial DPDP consent (required purposes) in the consent ledger.
  // Log failures explicitly rather than swallowing them silently — the user
  // can re-grant consent later via the consent manager.
  const consentResult = await recordInitialConsent(user.id);
  if (!consentResult.ok) {
    console.error("[SIGNUP] Initial consent recording failed", {
      userId: user.id,
      reason: consentResult.reason,
    });
  }

  if (!autoVerify) {
    // ── OTP-based email verification ──────────────────────────
    const otp = generateOtp();
    console.log(`[AUTH:OTP] ${email} verification code: ${otp}`);

    await prisma.verificationToken.create({
      data: {
        identifier: email,
        token: otp,
        userId: user.id,
        expires: new Date(Date.now() + TOKEN_TTL_MS),
      },
    });

    const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const { subject, html } = verificationEmailOtp(otp, base);
    // Best-effort: the account exists either way.
    await sendEmail({ to: email, subject, html }).catch((e) =>
      console.error("[AUTH] signup verification email failed", e),
    );
  }

  // Issue a CSRF cookie so subsequent state-changing requests (assessments,
  // org settings, etc.) can participate in the double-submit pattern without
  // depending on the Proxy to inject one.
  const csrfResponse = NextResponse.json({
    ok: true,
    verified: autoVerify,
    role: user.role,
  });
  setCsrfCookie(csrfResponse, generateCsrfToken());
  return csrfResponse;
  } catch (err) {
    console.error("[SIGNUP] Unhandled error", err);
    return NextResponse.json(
      { error: "Server error", details: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
