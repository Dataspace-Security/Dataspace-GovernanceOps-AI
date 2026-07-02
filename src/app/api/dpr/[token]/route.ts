import { NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { hashOtp, OTP_TTL_MS } from "@/lib/dsr/verification";
import { sendEmail, emailEnabled, dprOtpEmail } from "@/lib/mail";

const schema = z.object({
  type: z.enum([
    "access",
    "correction",
    "erasure",
    "nomination",
    "consent_withdrawal",
    "grievance",
  ]),
  principalName: z.string().min(1).max(200),
  principalEmail: z.string().email().max(200),
  details: z.string().max(4000).optional(),
});

const tooMany = (retryAfter: number) =>
  NextResponse.json(
    { error: "Too many requests", retryAfter },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );

/**
 * Public, unauthenticated Data Principal Request intake (per-org token).
 * S46-1: two-phase — this step only records a pending DsrVerification and
 * emails a one-time code; the DsrRequest is created by /verify once the
 * principal proves control of the email address (§8(2) / UC-RGT-04).
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  const limit = rateLimit(`dpr:${clientIp(req)}`, 5, 60_000);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const share = await prisma.dsrShare.findUnique({ where: { token } });
  if (!share || !share.enabled) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const { type, principalName, principalEmail, details } = parsed.data;

  // Per-recipient throttle: the IP limit alone is spoofable via forwarded
  // headers, and OTP mail to an arbitrary address is an email-bombing vector.
  const emailLimit = rateLimit(
    `dpr-email:${principalEmail.toLowerCase()}`,
    3,
    15 * 60_000,
  );
  if (!emailLimit.ok) return tooMany(emailLimit.retryAfter);

  // Deterministic code for Playwright only: requires the explicit env flag AND
  // email sending to be disabled, so it can never be active in production.
  const otp =
    !emailEnabled && process.env.E2E_FIXED_OTP
      ? process.env.E2E_FIXED_OTP
      : randomInt(0, 1_000_000).toString().padStart(6, "0");

  const verification = await prisma.dsrVerification.create({
    data: {
      orgId: share.orgId,
      type,
      principalName,
      principalEmail,
      details,
      // Salted with the row id so equal codes never share a digest.
      otpHash: "",
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    },
  });
  await prisma.dsrVerification.update({
    where: { id: verification.id },
    data: { otpHash: hashOtp(otp, verification.id) },
  });

  try {
    await sendEmail({ to: principalEmail, ...dprOtpEmail(otp) });
  } catch (e) {
    // Dead code without the email — remove the pending row and tell the user.
    console.error("DPR OTP email send failed", e);
    await prisma.dsrVerification
      .delete({ where: { id: verification.id } })
      .catch(() => null);
    return NextResponse.json(
      { error: "We could not send the verification email — please try again." },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true, verificationId: verification.id });
}
