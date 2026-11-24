import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { resolveLanding } from "@/lib/auth-landing";
import type { Landing } from "@/lib/auth-landing-rules";

export interface LandingResponse {
  landing: Landing;
  user: { email: string; name: string | null; role: string };
}

/**
 * GET /api/auth/landing — where the current session should go next.
 * Used by the unified auth flow after sign-in / verification / onboarding.
 */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const landing = await resolveLanding(user.id);
    if (!landing) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body: LandingResponse = {
      landing,
      user: { email: user.email, name: user.name ?? null, role: user.role },
    };
    return NextResponse.json(body, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[AUTH:LANDING] failed", err);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
