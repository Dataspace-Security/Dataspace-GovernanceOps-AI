import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin";
import { writeAudit } from "@/lib/audit";

const createSchema = z.object({
  name: z.string().min(1).max(160),
  billingEmail: z.string().email().optional(),
});

export async function POST(req: Request) {
  const auth = await requireAdminApi("SUPER_ADMIN");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const org = await prisma.organization.create({ data: parsed.data });
  await writeAudit(auth.user.id, "org.create", org.id, { name: org.name });
  return NextResponse.json({ ok: true, id: org.id });
}
