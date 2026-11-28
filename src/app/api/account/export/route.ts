import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** DPDP data export: returns all of the requesting user's own data as JSON. */
export async function GET() {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    include: {
      org: { select: { name: true } },
      // GovernanceOps personal data — we apply the DPDP Act to ourselves.
      consentRecords: true,
      taskAssignments: true,
    },
  });
  if (!user) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // The user's own activity trail (audit log entries where they are the actor).
  const activityLog = await prisma.auditLog.findMany({
    where: { actorId: user.id },
    orderBy: { createdAt: "desc" },
    take: 1000,
    select: { action: true, target: true, createdAt: true },
  });

  // Strip the password hash from the export.
  const { passwordHash, ...safe } = user;
  void passwordHash;

  const payload = {
    exportedAt: new Date().toISOString(),
    notice:
      "This is a copy of the personal data Dataspace GovernanceOps AI holds about you, exported under your right of access.",
    data: { ...safe, activityLog },
  };

  // We apply the DPDP Act to ourselves: a right-of-access request is itself a
  // logged processing activity.
  await writeAudit(user.id, "account.data.export", user.id);

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="governanceops-data-${user.id}.json"`,
    },
  });
import { hasPlanFeature } from "@/lib/billing";
}
