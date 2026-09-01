import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { addCors, corsPreflight } from "@/lib/cors";

/**
 * CORS-enabled purposes list for a consent share token.
 * Returns the org name and active purposes — used by the JS widget.
 */
export async function OPTIONS(req: Request) {
  return corsPreflight(req.headers.get("origin") ?? "");
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const origin = req.headers.get("origin") ?? "";

  const { token } = await params;
  const limit = rateLimit(`embed-purposes:${clientIp(req)}`, 30, 60_000);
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

  const [org, purposes] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: share.orgId },
      select: { name: true },
    }),
    prisma.consentPurposeDef.findMany({
      where: { orgId: share.orgId, active: true },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        description: true,
        required: true,
        noticeBody: true,
        noticeVersion: true,
      },
    }),
  ]);

  return addCors(
    NextResponse.json({
      orgName: org?.name ?? "Organisation",
      purposes,
    }),
    origin,
  );
}
