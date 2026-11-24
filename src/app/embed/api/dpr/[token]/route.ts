import { NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { hashOtp, OTP_TTL_MS } from "@/lib/dsr/verification";
import { sendEmail, emailEnabled, dprOtpEmail } from "@/lib/mail";
import { addCors, corsPreflight } from "@/lib/cors";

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
 * FE-03 (docs/review/2026-11-22): cookie-free Data Principal Request intake
 * for the embeddable widget.
 *
 * The embeddable DPR form lives inside a customer's page (a third-party
 * iframe) and called the in-app `/api/dpr/<token>` routes, which require the
 * double-submit CSRF cookie. Third-party cookies are blocked in Safari, all
 * iOS browsers, Brave and Chrome Incognito — and are sent only for
 * SameSite=None+Secure, so in practice no `csrf_token` cookie is available
 * and the proxy answered 403. Data principals could not file a rights request
 * through the embed.
 *
 * This route is token-scoped + rate-limited + CORS-enabled and authenticates
 * nothing from the browser, so the widget can call it directly. The OTP
 * still proves mailbox control before a request is created.
 */

export async function OPTIONS(req: Request) {
  return corsPreflight(req.headers.get("origin") ?? "");
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const origin = req.headers.get("origin") ?? "";

  const { token } = await params;

  // Distinct rate-limit buckets from the in-app intake so the two can't
  // throttle each other out; both are per-IP (spoofable, so the per-
  // recipient cap below is the real OTP-mail throttle).
  const limit = rateLimit(`embed-dpr:${clientIp(req)}`, 5, 60_000);
  if (!limit.ok) {
    return addCors(
      NextResponse.json(
        { error: "Too many requests", retryAfter: limit.retryAfter },
        { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
      ),
      origin,
    );
  }

  const share = await prisma.dsrShare.findUnique({ where: { token } });
  if (!share || !share.enabled) {
    return addCors(
      NextResponse.json({ error: "Not found" }, { status: 404 }),
      origin,
    );
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return addCors(
      NextResponse.json({ error: "Validation failed" }, { status: 422 }),
      origin,
    );
  }
  const { type, principalName, principalEmail, details } = parsed.data;

  // Per-recipient throttle: OTP mail to an arbitrary address is an
  // email-bombing vector; the IP cap alone is spoofable.
  const emailLimit = rateLimit(
    `embed-dpr-email:${principalEmail.toLowerCase()}`,
    3,
    15 * 60_000,
  );
  if (!emailLimit.ok) {
    return addCors(
      NextResponse.json(
        { error: "Too many requests", retryAfter: emailLimit.retryAfter },
        {
          status: 429,
          headers: { "Retry-After": String(emailLimit.retryAfter) },
        },
      ),
      origin,
    );
  }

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
      otpHash: "",
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    },
  });
  // Salted with the row id so equal codes never share a digest.
  await prisma.dsrVerification.update({
    where: { id: verification.id },
    data: { otpHash: hashOtp(otp, verification.id) },
  });

  try {
    await sendEmail({ to: principalEmail, ...dprOtpEmail(otp) });
  } catch (e) {
    console.error("[embed/dpr] OTP email send failed", e);
    await prisma.dsrVerification
      .delete({ where: { id: verification.id } })
      .catch(() => null);
    return addCors(
      NextResponse.json(
        {
          error: "We could not send the verification email — please try again.",
        },
        { status: 502 },
      ),
      origin,
    );
  }

  return addCors(
    NextResponse.json({ ok: true, verificationId: verification.id }),
    origin,
  );
}
