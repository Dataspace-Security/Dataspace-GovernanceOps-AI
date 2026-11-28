import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { draftBreachNotice } from "@/lib/ai/operational";
import { hasPlanFeature } from "@/lib/billing";

const schema = z.object({ audience: z.enum(["board", "principals"]) });

/** Draft a breach notice for an incident (AI when available; template fallback). */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser();
    if (user instanceof Response || !user.orgId) return user;
  if (!(await hasPlanFeature(user.orgId, "ai"))) {
    return NextResponse.json(
      { error: "This feature requires a higher plan." },
      { status: 403 },
    );
  }
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }

  const inc = await prisma.incident.findUnique({ where: { id } });
  if (!inc || inc.orgId !== user.orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const draft = await draftBreachNotice(
    {
      title: inc.title,
      type: inc.type,
      severity: inc.severity,
      dataCategories: inc.dataCategories,
      affectedCount: inc.affectedCount,
      description: inc.description,
    },
    parsed.data.audience,
  );
  return NextResponse.json(draft);
}
