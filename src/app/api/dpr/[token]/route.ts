import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { slaDueFor } from "@/lib/dsr/sla";

const schema = z.object({
  type: z.enum([
    "access",
    "correction",
    "erasure",
    "nomination",
    "consent_withdrawal",
    "grievance",
  ]),
  principalName: z.string().min(1).max(200),
  principalEmail: z.string().email().max(200),
  details: z.string().max(4000).optional(),
});

/** Public, unauthenticated Data Principal Request intake (per-org token). */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  const limit = rateLimit(`dpr:${clientIp(req)}`, 5, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const share = await prisma.dsrShare.findUnique({ where: { token } });
  if (!share || !share.enabled) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const { type, principalName, principalEmail, details } = parsed.data;

  const now = new Date();
  const request = await prisma.dsrRequest.create({
    data: {
      orgId: share.orgId,
      type,
      principalName,
      principalEmail,
      details,
      source: "portal",
      slaDueAt: slaDueFor(type, now),
      events: {
        create: { action: "submitted", note: `Filed via public portal` },
      },
    },
  });

  return NextResponse.json({ ok: true, id: request.id });
}
