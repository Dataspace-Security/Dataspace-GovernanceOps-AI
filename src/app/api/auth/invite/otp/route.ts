import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { issueOtp } from "@/lib/otp";

/**
 * Sends a one-time code to an admin-invited account so the invitee can prove
 * they control the mailbox before setting their password.
 *
 * AUTHZ-02: the code is now issued only to accounts that carry a valid,
 * unexpired invite link token (`token`), in addition to the code itself. The
 * 256-bit token is minted per invitation (orgs/members/invite,
 * admin/users/create) and shipped in the invite email, so a bare email
 * address no longer qualifies — which previously let an attacker who knew an
 * invited/OAuth-only address brute-force a 6-digit code into a full account
 * takeover. Limits are additionally per-email.
 *
 * Always answers `{ ok: true }` for a well-formed email so the endpoint can't
 * be used to probe which addresses were invited.
 */
const schema = z.object({
  email: z.string().trim().email(),
  // Optional in the request: when absent or invalid we simply don't issue a
  // code (see below) — the shape of the 200 response is unchanged, so the
  // endpoint still cannot probe which addresses were invited.
  token: z.string().optional(),
});

export async function POST(req: Request) {
  const limit = rateLimit(`invite-otp:${clientIp(req)}`, 3, 60_000);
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
  const token = parsed.data.token;

  // Second, per-address throttle: the per-IP limit is bypassable by rotating
  // exit addresses (and the X-Forwarded-For the limiter sees is client
  // influenced until REL-02 lands), so a per-email cap bounds code issuing.
  const emailLimit = rateLimit(`invite-otp-email:${email}`, 5, 60_000);
  if (!emailLimit.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a minute." },
      { status: 429 },
    );
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        // "Flagged as invited": the admin invite path always sets a
        // placeholder passwordHash. A real sign-up / OAuth account has no
        // credential yet but also no placeholder hash, so it never
        // qualifies here (that is the AUTHZ-02 takeover vector that this
        // restriction closes).
        passwordHash: true,
        accounts: { where: { password: { not: null } }, take: 1 },
      },
    });

    // Only explicitly invited accounts qualify: a placeholder hash is set
    // AND no credential has ever been created.
    if (!user || !user.passwordHash || user.accounts.length > 0) {
      return NextResponse.json({ ok: true });
    }

    // AUTHZ-02: a valid, unexpired, account-bound invite link token is
    // required before a code is issued. A missing/invalid/expired token
    // (or one bound to another account) means no code — but the response is
    // still the same `{ ok: true }` so the endpoint stays unprobeable.
    const invite = token
      ? await prisma.verificationToken.findUnique({
          where: { token },
          select: { expires: true, userId: true },
        })
      : null;
    if (!invite || invite.userId !== user.id || invite.expires < new Date()) {
      return NextResponse.json({ ok: true });
    }

    await issueOtp(email, user.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[AUTH:INVITE_OTP] failed", { email, err });
    return NextResponse.json(
      { error: "Could not send the code. Please try again." },
      { status: 500 },
    );
  }
}
