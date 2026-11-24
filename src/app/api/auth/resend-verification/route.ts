import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { issueOtp } from "@/lib/otp";

const schema = z.object({ email: z.string().email() });

/**
 * Re-send a mailbox-ownership code for a real, still-unverified account.
 *
 * AUTHZ-02 / AUTHZ-05: the code is now issued through the shared helper, so it
 * is stored hashed, valid for 10 minutes, capped at 5 attempts, and is never
 * written to the application log (it reaches the user only in the email body).
 */
export async function POST(req: Request) {
  const limit = rateLimit(`resend:${clientIp(req)}`, 3, 60_000);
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

  // A per-address cap too: the per-IP limit is bypassable by rotating exit
  // addresses (and by client-influenced X-Forwarded-For, REL-02).
  const emailLimit = rateLimit(`resend-email:${email}`, 5, 60_000);
  if (!emailLimit.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a minute." },
      { status: 429 },
    );
  }

  const user = await prisma.user.findUnique({ where: { email } });
  // Only (re)send for a real, still-unverified account.
  if (user && !user.emailVerified) {
    await issueOtp(email, user.id);
  }

  return NextResponse.json({ ok: true });
}
