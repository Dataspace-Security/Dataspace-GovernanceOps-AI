/**
 * Feature-gate helpers for API routes (API-15).
 *
 * Usage in a route handler:
 *   const user = await requireFeature("governance")(user);
 *   if (!user) return;  // 403 or 400 already returned
 */

import { NextResponse } from "next/server";
import { hasPlanFeature } from "@/lib/billing";

type AuthUser = {
  id: string;
  orgId?: string | null;
  role: string;
  email: string;
};

/**
 * Returns a function that checks both org presence and plan feature access.
 * Passes the user through when both pass, returns the error response when not.
 * Works with the union type returned by requireUser()/requireRole().
 */
export function requireFeature(feature: string) {
  return async function check(
    user: AuthUser | null | undefined | Response,
  ): Promise<AuthUser | Response | null> {
    // Handle the union type from requireUser() — if it's a Response, it's already an error
    if (user instanceof Response) return user;
    if (!user || !user.orgId) {
      return NextResponse.json(
        { error: "No organisation" },
        { status: 400 },
      );
    }
    if (!(await hasPlanFeature(user.orgId, feature))) {
      return NextResponse.json(
        {
          error: `This feature requires a higher plan. Upgrade to continue.`,
          code: "FEATURE_GATED",
          feature,
        },
        { status: 403 },
      );
    }
    return user;
  };
}

