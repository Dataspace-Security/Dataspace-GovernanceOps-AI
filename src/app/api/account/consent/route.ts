import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/session";
import { getConsentState, setConsent } from "@/lib/consent";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ consents: await getConsentState(user.id) });
}

const schema = z.object({
  purposeKey: z.string().min(1),
  granted: z.boolean(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }

  const result = await setConsent(
    user.id,
    parsed.data.purposeKey,
    parsed.data.granted,
  );
  if (!result.ok) {
    return NextResponse.json(
      {
        error:
          result.reason === "required"
            ? "This consent is required to use the service."
            : "Unknown consent purpose.",
      },
      { status: 409 },
    );
  }

  await writeAudit(
    user.id,
    parsed.data.granted ? "consent.grant" : "consent.withdraw",
    parsed.data.purposeKey,
  );
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
