import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuditPack, buildAuditPackPdf } from "@/lib/compliance/audit-pack";
import { isShareActive } from "@/lib/compliance/audit-pack-share";
import { writeAudit } from "@/lib/audit";
import { rateLimit, clientIp } from "@/lib/rateLimit";

/**
 * Public, unauthenticated Audit Pack download via a tokenised share link
 * (Sprint 34). Returns 404 unless the share exists, is enabled and unexpired.
 * Scoped to the share's framework; the internal activity trail is omitted.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  // Building the pack PDF is expensive; throttle this unauthenticated endpoint.
  const limit = rateLimit(`audit-pack:${clientIp(req)}`, 10, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const { token } = await params;
  const share = await prisma.auditPackShare.findUnique({ where: { token } });
  if (!isShareActive(share)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const pack = await getAuditPack(share!.orgId, {
    framework: share!.framework,
    includeActivity: false,
  });
  const bytes = await buildAuditPackPdf(pack);

  await writeAudit(null, "audit-pack.public-export", share!.orgId);
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="dpdp-audit-pack.pdf"`,
    },
  });
}
