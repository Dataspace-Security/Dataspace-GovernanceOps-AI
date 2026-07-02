import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { buildAuthUrl, encodeState } from "@/lib/connectors/oauth";
import { effectiveProviderCreds } from "@/lib/connectors/credentials";

/** Begin a live OAuth connect: redirect to the provider's consent screen. */
export async function GET(req: Request) {
  const user = await requireUser();
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const provider = new URL(req.url).searchParams.get("provider") ?? "";
  const origin = new URL(req.url).origin;
  const redirectUri = `${origin}/api/integrations/oauth/callback`;
  const creds = await effectiveProviderCreds(user.orgId, provider);
  const url = buildAuthUrl(
    provider,
    redirectUri,
    encodeState(user.orgId, provider),
    creds,
  );
  if (!url) {
    // Not configured (no creds) — bounce back to the integrations page.
    return NextResponse.redirect(
      `${origin}/en/admin/integrations?oauth=unconfigured`,
    );
  }
  return NextResponse.redirect(url);
}
