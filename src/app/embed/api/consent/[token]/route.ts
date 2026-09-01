import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { onConsentWithdrawn } from "@/lib/consent/erasure-hook";
import { addCors, corsPreflight } from "@/lib/cors";

const schema = z.object({
  subjectRef: z.string().min(1).max(200),
  purposeId: z.string().min(1),
  granted: z.boolean(),
  source: z.enum(["portal", "api", "import"]).default("portal"),
});

/**
 * CORS-enabled public consent capture.
 * Accepts cross-origin POST from client websites.
 */
export async function OPTIONS(req: Request) {
  return corsPreflight(req.headers.get("origin") ?? "");
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const origin = req.headers.get("origin") ?? "";

  const { token } = await params;
  const limit = rateLimit(`embed-consent:${clientIp(req)}`, 30, 60_000);
  if (!limit.ok) {
    return addCors(
      NextResponse.json({ error: "Too many requests" }, { status: 429 }),
      origin,
    );
  }

  const share = await prisma.consentShare.findUnique({ where: { token } });
  if (!share || !share.enabled) {
    return addCors(
      NextResponse.json({ error: "Not found" }, { status: 404 }),
      origin,
    );
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return addCors(
      NextResponse.json({ error: "Validation failed" }, { status: 422 }),
      origin,
    );
  }
  const { subjectRef, purposeId, granted, source } = parsed.data;

  const purpose = await prisma.consentPurposeDef.findUnique({
    where: { id: purposeId },
  });
  if (!purpose || purpose.orgId !== share.orgId || !purpose.active) {
    return addCors(
      NextResponse.json({ error: "Invalid purpose" }, { status: 422 }),
      origin,
    );
  }

  await prisma.consentEntry.create({
    data: {
      orgId: share.orgId,
      purposeId,
      subjectRef,
      granted,
      source,
      noticeVersion: purpose.noticeVersion,
    },
  });

  if (!granted) {
    try {
      await onConsentWithdrawn(share.orgId, subjectRef, purposeId);
    } catch (e) {
      console.error("consent-withdrawal erasure hook failed", e);
    }
  }

  return addCors(NextResponse.json({ ok: true }), origin);
}
