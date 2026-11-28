import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

const schema = z.object({
  vendorId: z.string().min(1),
  status: z.enum(["none", "drafting", "sent", "signed", "expired"]).optional(),
  effectiveDate: z.string().datetime().nullable().optional(),
  expiryDate: z.string().datetime().nullable().optional(),
  documentUrl: z.string().url().nullable().optional(),
  flowDowns: z.array(z.string().max(60)).max(20).optional(),
  notes: z.string().max(4000).nullable().optional(),
});

const toDate = (v: string | null | undefined) =>
  v === undefined ? undefined : v === null ? null : new Date(v);

/** Upsert a vendor's DPA lifecycle state (Admin, audited). */
export async function PATCH(req: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const { vendorId, status, flowDowns, notes } = parsed.data;

  const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor || vendor.orgId !== user.orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const data = {
    status,
    flowDowns,
    notes: notes ?? undefined,
    effectiveDate: toDate(parsed.data.effectiveDate),
    expiryDate: toDate(parsed.data.expiryDate),
    documentUrl: parsed.data.documentUrl ?? undefined,
  };

  await prisma.vendorDpa.upsert({
    where: { vendorId },
    update: data,
    create: {
      orgId: user.orgId,
      vendorId,
      status: status ?? "none",
      flowDowns: flowDowns ?? [],
      notes: notes ?? null,
      effectiveDate: toDate(parsed.data.effectiveDate) ?? null,
      expiryDate: toDate(parsed.data.expiryDate) ?? null,
      documentUrl: parsed.data.documentUrl ?? null,
    },
  });
  // Keep the legacy Vendor.dpaSigned flag in sync.
  if (status) {
    await prisma.vendor.update({
      where: { id: vendorId },
      data: { dpaSigned: status === "signed" },
    });
  }
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "vendor.dpa.update", target: vendorId },
  });

  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
