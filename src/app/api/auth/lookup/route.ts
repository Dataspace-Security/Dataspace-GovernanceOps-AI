import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";

/**
 * Email-first entry point for the unified sign-in / sign-up flow.
 *
 * Tells the client which step comes next for an email address:
 *   - "new"       → no account: collect signup details
 *   - "password"  → credential account: ask for the password
 *   - "invited"   → account was created by an admin invite and has never set
 *                   a password: collect password + consent, then prove the
 *                   email with an OTP
 *   - "oauth"     → account exists but signs in with Google / Microsoft
 *
 * This necessarily reveals whether an email is registered, which the old
 * signup form already did ("email already registered"). Rate limiting keeps
 * bulk enumeration impractical.
 */
const LOOKUP_LIMIT = 10;
const LOOKUP_WINDOW_MS = 60_000;

const schema = z.object({ email: z.string().trim().email() });

export type LookupStatus = "new" | "password" | "invited" | "oauth";

/**
 * AUTHZ-12: the response carries only the step indicator, never the
 * invitee's name / role / organisation. Those were previously returned for
 * the "invited" state and let an anonymous caller map which addresses are
 * takeover-ready and which hold ADMIN — the target-selection feed for
 * AUTHZ-02. Org/role are shown by the UI only after the invite is
 * verified (the invite token + code), not by the lookup.
 */
export interface LookupResponse {
  status: LookupStatus;
  verified?: boolean;
}

export async function POST(req: Request) {
  const limit = rateLimit(
    `auth-lookup:${clientIp(req)}`,
    LOOKUP_LIMIT,
    LOOKUP_WINDOW_MS,
  );
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 422 },
    );
  }
  const email = parsed.data.email.toLowerCase();

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        emailVerified: true,
        passwordHash: true,
        accounts: { select: { providerId: true, password: true }, take: 10 },
      },
    });

    if (!user) {
      return NextResponse.json({ status: "new" } satisfies LookupResponse);
    }

    const credential = user.accounts.find((a) => a.password);
    if (credential) {
      return NextResponse.json({
        status: "password",
        verified: user.emailVerified,
      } satisfies LookupResponse);
    }

    // No credential row: either an admin-invited account (placeholder hash,
    // never signed in) or a pure OAuth account. AUTHZ-12: respond with only
    // the step — no org/role/name disclosure to anonymous callers.
    if (user.passwordHash) {
      return NextResponse.json({
        status: "invited",
        verified: user.emailVerified,
      } satisfies LookupResponse);
    }

    if (user.accounts.length > 0) {
      return NextResponse.json({
        status: "oauth",
        verified: user.emailVerified,
      } satisfies LookupResponse);
    }

    // Orphaned legacy row: no credential, no OAuth account, never signed in.
    // Let the person claim it through the normal new-user path (OTP or
    // Google); Better Auth signs the existing user in and marks them verified.
    return NextResponse.json({ status: "new" } satisfies LookupResponse);
  } catch (err) {
    console.error("[AUTH:LOOKUP] failed", { email, err });
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
