import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import {
  otpMatches,
  verificationState,
  MAX_OTP_ATTEMPTS,
} from "@/lib/dsr/verification";
import { slaDueFor } from "@/lib/dsr/sla";

const schema = z.object({
  verificationId: z.string().min(1).max(64),
  otp: z.string().regex(/^\d{6}$/),
});

/**
 * S46-1 — confirm the emailed OTP and create the verified DsrRequest.
 * Wrong codes burn an attempt (max 5); expired/locked/consumed verifications
 * require re-submitting the intake form.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  const limit = rateLimit(`dprv:${clientIp(req)}`, 10, 60_000);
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
  const { verificationId, otp } = parsed.data;

  const v = await prisma.dsrVerification.findUnique({
    where: { id: verificationId },
  });
  if (!v || v.orgId !== share.orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const now = new Date();
  const state = verificationState(v, now);
  // 410 → the form restarts from step one; 409 → already filed, nothing to redo.
  if (state === "consumed") {
    return NextResponse.json(
      { error: "This code was already used — your request has been filed." },
      { status: 409 },
    );
  }
  if (state === "locked") {
    return NextResponse.json(
      { error: "Too many incorrect codes — please submit your request again." },
      { status: 410 },
    );
  }
  if (state === "expired") {
    return NextResponse.json(
      { error: "Code expired — please submit your request again." },
      { status: 410 },
    );
  }

  if (!otpMatches(otp, v.id, v.otpHash)) {
    const updated = await prisma.dsrVerification.update({
      where: { id: v.id },
      data: { attempts: { increment: 1 } },
    });
    const remaining = Math.max(0, MAX_OTP_ATTEMPTS - updated.attempts);
    // Final failed attempt returns 410 so the form sends the user back to
    // step one instead of stranding them on a locked code entry.
    return NextResponse.json(
      {
        error: remaining
          ? `Incorrect code — ${remaining} attempt(s) remaining.`
          : "Too many incorrect codes — please submit your request again.",
      },
      { status: remaining ? 422 : 410 },
    );
  }

  // Consume exactly once — a concurrent duplicate confirm loses this race.
  const consumed = await prisma.dsrVerification.updateMany({
    where: { id: v.id, consumedAt: null },
    data: { consumedAt: now },
  });
  if (consumed.count === 0) {
    return NextResponse.json(
      { error: "This code was already used — your request has been filed." },
      { status: 409 },
    );
  }

  const request = await prisma.dsrRequest.create({
    data: {
      orgId: v.orgId,
      type: v.type,
      principalName: v.principalName,
      principalEmail: v.principalEmail,
      details: v.details,
      source: "portal",
      identityVerified: true,
      verifiedAt: now,
      slaDueAt: slaDueFor(v.type, now),
      events: {
        create: {
          action: "submitted",
          note: "Filed via public portal — identity verified by email OTP",
        },
      },
    },
  });

  return NextResponse.json({ ok: true, id: request.id });
}
