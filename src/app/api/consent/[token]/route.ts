import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";

const schema = z.object({
  subjectRef: z.string().min(1).max(200),
  purposeId: z.string().min(1),
  granted: z.boolean(),
  source: z.enum(["portal", "api", "import"]).default("portal"),
});

/** Public consent capture — append a grant/withdrawal to the ledger. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const limit = rateLimit(`consent:${clientIp(req)}`, 20, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const share = await prisma.consentShare.findUnique({ where: { token } });
  if (!share || !share.enabled) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const { subjectRef, purposeId, granted, source } = parsed.data;

  // The purpose must belong to the same org as the share token.
  const purpose = await prisma.consentPurposeDef.findUnique({
    where: { id: purposeId },
  });
  if (!purpose || purpose.orgId !== share.orgId || !purpose.active) {
    return NextResponse.json({ error: "Invalid purpose" }, { status: 422 });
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

  return NextResponse.json({ ok: true });
}
