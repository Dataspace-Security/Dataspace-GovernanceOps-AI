import { NextResponse } from "next/server";
import { auth } from "@/auth";
import type { User } from "@prisma/client";

/**
 * Lightweight role-only endpoint for the proxy middleware.
 * Reads the session cookie from the incoming request headers and
 * delegates to Better Auth's getSession to verify the HMAC-signed
 * session_token cookie.
 */
export async function GET(req: Request) {
  try {
    const result = await auth.api.getSession({
      headers: req.headers,
    });

    if (!result?.user) {
      return NextResponse.json(null, { status: 401 });
    }

    const user = result.user as User;
    if (!user.role) {
      return NextResponse.json(null, { status: 401 });
    }

    return NextResponse.json({ role: user.role });
  } catch {
    return NextResponse.json(null, { status: 401 });
  }
}
