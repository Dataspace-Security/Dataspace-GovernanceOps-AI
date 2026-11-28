import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import {
  CREDENTIAL_FIELDS,
  setOrgCredentials,
} from "@/lib/connectors/credentials";

const schema = z.object({
  provider: z.string().min(1),
  values: z.record(z.string(), z.string()),
});

/**
 * Save this org's own credentials for a connector (Admin). Secrets are stored
 * encrypted; a blank secret keeps the existing value. The org's credentials
 * take precedence over the platform env for OAuth + AWS sync.
 */
export async function POST(req: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { provider, values } = parsed.data;
  if (!CREDENTIAL_FIELDS[provider]) {
    return NextResponse.json({ error: "Unknown provider" }, { status: 422 });
  }

  await setOrgCredentials(user.orgId, provider, values, user.id);
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
