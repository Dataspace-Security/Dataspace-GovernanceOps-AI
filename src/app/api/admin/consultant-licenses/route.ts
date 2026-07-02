import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi, isSuper } from "@/lib/admin";
import { writeAudit } from "@/lib/audit";
import { getFrameworkProduct } from "@/lib/framework-catalog";

/**
 * Platform admin: issue (or resize) a Consultant License — seats for one
 * framework granted to a CONSULTANT. Super Admin only (cross-tenant). Idempotent
 * on (consultantUserId, frameworkKey); seatsTotal can't drop below seatsUsed.
 */
const schema = z.object({
  consultantUserId: z.string().min(1),
  frameworkKey: z.string().min(1),
  seatsTotal: z.number().int().min(0).max(10000),
});

export async function POST(req: Request) {
  const auth = await requireAdminApi("ADMIN");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!isSuper(auth.user.role)) {
    return NextResponse.json({ error: "Super Admin only" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { consultantUserId, frameworkKey, seatsTotal } = parsed.data;

  const product = getFrameworkProduct(frameworkKey);
  if (!product || product.planGranted) {
    return NextResponse.json(
      { error: "Not a licensable framework" },
      { status: 422 },
    );
  }
  const consultant = await prisma.user.findUnique({
    where: { id: consultantUserId },
    select: { role: true },
  });
  if (!consultant || consultant.role !== "CONSULTANT") {
    return NextResponse.json(
      { error: "Target user is not a consultant" },
      { status: 422 },
    );
  }

  const existing = await prisma.consultantLicense.findUnique({
    where: {
      consultantUserId_frameworkKey: { consultantUserId, frameworkKey },
    },
    select: { seatsUsed: true },
  });
  if (existing && seatsTotal < existing.seatsUsed) {
    return NextResponse.json(
      { error: `Cannot drop below ${existing.seatsUsed} seats in use` },
      { status: 409 },
    );
  }

  const license = await prisma.consultantLicense.upsert({
    where: {
      consultantUserId_frameworkKey: { consultantUserId, frameworkKey },
    },
    update: { seatsTotal },
    create: { consultantUserId, frameworkKey, seatsTotal },
  });
  await writeAudit(auth.user.id, "consultant-license.issue", license.id, {
    consultantUserId,
    frameworkKey,
    seatsTotal,
  });
  return NextResponse.json({ ok: true, id: license.id });
}
