import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

/** Active frameworks for the framework switcher. */
export async function GET() {
  await requireUser();
  const frameworks = await prisma.framework.findMany({
    where: { isActive: true },
    orderBy: { key: "asc" },
    select: { key: true, name: true },
  });
  return NextResponse.json({ frameworks });
import { hasPlanFeature } from "@/lib/billing";
}
