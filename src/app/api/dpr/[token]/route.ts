import { NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { hashOtp, OTP_TTL_MS } from "@/lib/dsr/verification";
import { sendEmail, dprOtpEmail } from "@/lib/mail";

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
  if (!limit.ok) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const share = await prisma.dsrShare.findUnique({ where: { token } });
  if (!share || !share.enabled) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const { type, principalName, principalEmail, details } = parsed.data;

  const otp = randomInt(0, 1_000_000).toString().padStart(6, "0");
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

  await sendEmail({ to: principalEmail, ...dprOtpEmail(otp) });

  return NextResponse.json({ ok: true, verificationId: verification.id });
}
