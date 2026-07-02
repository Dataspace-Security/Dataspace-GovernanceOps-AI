import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  requireConsultant,
  listClients,
  getConsultantCapacity,
} from "@/lib/consultant";
import { canOnboardClient } from "@/lib/consultant/capacity";
import { writeAudit } from "@/lib/audit";

/** The consultant's client list (with readiness + gaps). */
export async function GET() {
  const user = await requireConsultant();
  const clients = await listClients(user.id, user.role);
  return NextResponse.json({ clients });
}

const schema = z.object({ name: z.string().min(1).max(200) });

/** Onboard a new client: creates the Organization + a ClientEngagement. */
export async function POST(req: Request) {
  const user = await requireConsultant();
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }

  // Client-count cap (S41) — Super Admins are uncapped.
  if (user.role !== "SUPER_ADMIN") {
    const cap = await getConsultantCapacity(user.id);
    if (!canOnboardClient(cap)) {
      return NextResponse.json(
        {
          error: `You've reached your client limit (${cap.activeClients}/${cap.maxClients}). Contact your administrator to raise it.`,
        },
        { status: 403 },
      );
    }
  }

  const org = await prisma.organization.create({
    data: { name: parsed.data.name },
  });
  await prisma.clientEngagement.create({
    data: { consultantUserId: user.id, clientOrgId: org.id, status: "active" },
  });
  await writeAudit(user.id, "consultant.client.create", org.id, {
    name: parsed.data.name,
  });
  return NextResponse.json({ clientOrgId: org.id });
}
