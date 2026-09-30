import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { isPasswordBreached, passwordRule } from "@/lib/validation";

/**
 * Pre-flight password policy check for the login screen so a new user learns
 * about a weak or breached password *before* the verification code is sent —
 * not after they have already proven their email.
 *
 * Only the policy verdict is returned; the password is never stored or logged.
 */
const schema = z.object({ password: passwordRule });

export async function POST(req: Request) {
  const limit = rateLimit(`password-check:${clientIp(req)}`, 20, 60_000);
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

  if (await isPasswordBreached(parsed.data.password)) {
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

  return NextResponse.json({ ok: true });
}
