import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireConsultant } from "@/lib/consultant";
import { canAccessClient } from "@/lib/consultant-rbac";
import { writeAudit } from "@/lib/audit";

/**
 * Consultant sets a client's SEBI CSCRF RE profile (S42) — RE type + CSCRF
 * category, which drives graded scoping. Engagement-authorized. The category
 * is recorded as "self_declared" on the client's behalf.
 */
const schema = z.object({
  reType: z.string().min(1).max(60),
  reCategory: z.enum([
    "mii",
    "qualified",
    "mid_size",
    "small_size",
    "self_certification",
  ]),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ orgId: string }> },
) {
  const user = await requireConsultant();
  const { orgId } = await params;

  const ids =
    user.role === "SUPER_ADMIN"
      ? [orgId]
      : (
          await prisma.clientEngagement.findMany({
            where: { consultantUserId: user.id, status: "active" },
            select: { clientOrgId: true },
          })
        ).map((e) => e.clientOrgId);
  if (!canAccessClient(user.role, ids, orgId)) {
    return NextResponse.json({ error: "No engagement" }, { status: 403 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { reType, reCategory } = parsed.data;

  await prisma.sebiProfile.upsert({
    where: { orgId },
    update: { reType, reCategory, categorySource: "self_declared" },
    create: { orgId, reType, reCategory, categorySource: "self_declared" },
  });
  await writeAudit(user.id, "consultant.sebi-profile.set", orgId, {
    reType,
    reCategory,
  });
  return NextResponse.json({ ok: true });
}
