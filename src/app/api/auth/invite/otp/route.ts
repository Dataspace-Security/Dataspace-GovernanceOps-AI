import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { issueOtp } from "@/lib/otp";

/**
 * Sends a one-time code to an admin-invited account so the invitee can prove
 * they control the mailbox before setting their password.
 *
 * Always answers `{ ok: true }` for a well-formed email so the endpoint can't
 * be used to probe which addresses were invited.
 */
const schema = z.object({ email: z.string().trim().email() });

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

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        accounts: { where: { password: { not: null } }, take: 1 },
      },
    });
    // Only accounts that have never set a credential qualify.
    if (user && user.accounts.length === 0) {
      await issueOtp(email, user.id);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[AUTH:INVITE_OTP] failed", { email, err });
    return NextResponse.json(
      { error: "Could not send the code. Please try again." },
      { status: 500 },
    );
  }
}
