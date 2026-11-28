import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { decodeState, exchangeCode } from "@/lib/connectors/oauth";
import { effectiveProviderCreds } from "@/lib/connectors/credentials";
import { setConnectorTokens } from "@/lib/connectors/tokens";

/** OAuth redirect target: exchange the code, store encrypted tokens, connect. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = url.origin;
  const back = (q: string) =>
    NextResponse.redirect(`${origin}/en/admin/integrations?oauth=${q}`);

  const user = await requireUser();
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) return back("error");

  const decoded = decodeState(state);
  // State must be valid and bound to this admin's org (CSRF + tenant safety).
  if (!decoded || decoded.orgId !== user.orgId) return back("error");

  const redirectUri = `${origin}/api/integrations/oauth/callback`;
  const creds = await effectiveProviderCreds(user.orgId, decoded.provider);
  const tokens = await exchangeCode(decoded.provider, code, redirectUri, creds);
  if (!tokens) return back("error");

  const connector = await prisma.connector.upsert({
    where: {
      orgId_provider: { orgId: user.orgId, provider: decoded.provider },
    },
    update: {},
    create: { orgId: user.orgId, provider: decoded.provider, status: "active" },
  });
  await setConnectorTokens(connector.id, tokens);

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "integration.oauth.connect",
      target: decoded.provider,
    },
  });

  return back("connected");
}
