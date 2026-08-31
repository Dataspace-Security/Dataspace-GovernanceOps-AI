import { NextResponse } from "next/server";
import { requireRole, ForbiddenError } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { buildInvoiceNumber } from "@/lib/invoices";

const querySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(["paid", "issued", "draft", "void"]).optional(),
});

/** GET /api/billing/invoices — paginated list of org invoices */
export async function GET(req: Request) {
  let user;
  try {
    user = await requireRole("ADMIN");
  } catch (e) {
    if (e instanceof ForbiddenError) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    throw e;
  }

  const isSuperAdmin = user.role === "SUPER_ADMIN";
  const { searchParams } = new URL(req.url);
  const parsed = querySchema.safeParse(Object.fromEntries(searchParams));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query parameters" },
      { status: 422 },
    );
  }
  const { page, limit, status } = parsed.data;

  const targetOrgId = searchParams.get("orgId");
  const orgId =
    isSuperAdmin && targetOrgId && targetOrgId !== user.orgId
      ? targetOrgId
      : user.orgId!;
  if (!orgId) {
    return NextResponse.json({ error: "No organisation" }, { status: 400 });
  }

  const where: Record<string, unknown> = { orgId };
  if (status) where.status = status;

  const [invoices, total] = await Promise.all([
    prisma.invoice.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.invoice.count({ where }),
  ]);

  // Resolve plan names via separate lookup
  const planKeys = [...new Set(invoices.map((inv) => inv.planKey))];
  const plans = await prisma.plan.findMany({
    where: { key: { in: planKeys } },
    select: { key: true, name: true },
  });
  const planKeyToName = Object.fromEntries(plans.map((p) => [p.key, p.name]));

  const data = invoices.map((inv) => ({
    id: inv.id,
    invoiceNumber: buildInvoiceNumber(inv.id, inv.createdAt),
    status: inv.status,
    amountPaise: inv.amountPaise,
    currency: inv.currency,
    periodStart: inv.periodStart.toISOString().slice(0, 10),
    periodEnd: inv.periodEnd.toISOString().slice(0, 10),
    paidAt: inv.paidAt?.toISOString().slice(0, 10) ?? null,
    createdAt: inv.createdAt.toISOString().slice(0, 10),
    planName: planKeyToName[inv.planKey] ?? inv.planKey,
  }));

  return NextResponse.json({ invoices: data, total, page, limit });
}
