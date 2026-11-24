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
import { addCors, corsPreflight } from "@/lib/cors";

const schema = z.object({
  verificationId: z.string().min(1).max(64),
  otp: z.string().regex(/^\d{6}$/),
});

/**
 * FE-03 (docs/review/2026-11-22): cookie-free confirmation of the emailed
 * OTP for the embeddable DPR widget. Mirrors /api/dpr/<token>/verify but is
 * token-scoped + rate-limited + CORS-enabled and requires no browser cookie,
 * so a third-party iframe (Safari / iOS / Brave / Incognito) can complete
 * the two-phase intake. The OTP is the trust boundary: it proves mailbox
 * control before a verified DsrRequest is created.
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

  const limit = rateLimit(`embed-dprv:${clientIp(req)}`, 10, 60_000);
  if (!limit.ok) {
    return addCors(
      NextResponse.json({ error: "Too many requests" }, { status: 429 }),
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
  const { verificationId, otp } = parsed.data;

  const v = await prisma.dsrVerification.findUnique({
    where: { id: verificationId },
  });
  if (!v || v.orgId !== share.orgId) {
    return addCors(
      NextResponse.json({ error: "Not found" }, { status: 404 }),
      origin,
    );
  }

  const now = new Date();
  const state = verificationState(v, now);
  if (state === "consumed") {
    return addCors(
      NextResponse.json(
        { error: "This code was already used — your request has been filed." },
        { status: 409 },
      ),
      origin,
    );
  }
  if (state === "locked") {
    return addCors(
      NextResponse.json(
        {
          error: "Too many incorrect codes — please submit your request again.",
        },
        { status: 410 },
      ),
      origin,
    );
  }
  if (state === "expired") {
    return addCors(
      NextResponse.json(
        { error: "Code expired — please submit your request again." },
        { status: 410 },
      ),
      origin,
    );
  }

  if (!otpMatches(otp, v.id, v.otpHash)) {
    const updated = await prisma.dsrVerification.update({
      where: { id: v.id },
      data: { attempts: { increment: 1 } },
    });
    const remaining = Math.max(0, MAX_OTP_ATTEMPTS - updated.attempts);
    return addCors(
      NextResponse.json(
        {
          error: remaining
            ? `Incorrect code — ${remaining} attempt(s) remaining.`
            : "Too many incorrect codes — please submit your request again.",
        },
        { status: remaining ? 422 : 410 },
      ),
      origin,
    );
  }

  // Consume exactly once — a concurrent duplicate confirm loses this race.
  const consumed = await prisma.dsrVerification.updateMany({
    where: { id: v.id, consumedAt: null },
    data: { consumedAt: now },
  });
  if (consumed.count === 0) {
    return addCors(
      NextResponse.json(
        { error: "This code was already used — your request has been filed." },
        { status: 409 },
      ),
      origin,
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
          note: "Filed via embed portal — identity verified by email OTP",
        },
      },
    },
  });

  return addCors(NextResponse.json({ ok: true, id: request.id }), origin);
}
