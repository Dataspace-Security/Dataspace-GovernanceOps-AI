import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

const createSchema = z.object({
  vendorId: z.string().min(1),
  name: z.string().min(1).max(200),
  purpose: z.string().max(300).optional(),
  location: z.string().max(120).optional(),
});

async function ownsVendor(orgId: string, vendorId: string) {
  const v = await prisma.vendor.findUnique({ where: { id: vendorId } });
  return v?.orgId === orgId;
}

/** Add a sub-processor under a vendor (Admin). */
export async function POST(req: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  if (!(await ownsVendor(user.orgId, parsed.data.vendorId))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const s = await prisma.subProcessor.create({ data: parsed.data });
  return NextResponse.json({ ok: true, id: s.id });
}

/** Remove a sub-processor (Admin). */
export async function DELETE(req: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = z
    .object({ id: z.string().min(1) })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const sub = await prisma.subProcessor.findUnique({
    where: { id: parsed.data.id },
    include: { vendor: { select: { orgId: true } } },
  });
  if (!sub || sub.vendor.orgId !== user.orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.subProcessor.delete({ where: { id: parsed.data.id } });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
