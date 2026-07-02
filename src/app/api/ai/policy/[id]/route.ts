import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { writeAudit } from "@/lib/audit";

async function owned(id: string, orgId: string) {
  return prisma.generatedPolicy.findFirst({ where: { id, orgId } });
}

/** Get one policy (content). */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { orgId } = await requireOrg();
  const { id } = await params;
  const p = await owned(id, orgId);
  if (!p) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ policy: p });
}

/** Edit the draft content. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;
  const p = await owned(id, orgId);
  if (!p) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const parsed = z
    .object({ content: z.string().max(20000) })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const policy = await prisma.generatedPolicy.update({
    where: { id },
    data: { content: parsed.data.content },
  });
  await writeAudit(user.id, "ai.policy.edit", id, {});
  return NextResponse.json({ ok: true, policy });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;
  const p = await owned(id, orgId);
  if (!p) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.generatedPolicy.delete({ where: { id } });
  await writeAudit(user.id, "ai.policy.delete", id, {});
  return NextResponse.json({ ok: true });
}
