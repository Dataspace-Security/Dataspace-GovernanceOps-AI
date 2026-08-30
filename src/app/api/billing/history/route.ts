import { NextResponse } from "next/server";
import { requireRole, ForbiddenError } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getOrgPaymentHistory } from "@/lib/payments/payment-history";

export const dynamic = "force-dynamic";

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
  const targetOrgId = searchParams.get("orgId");
  const orgId =
    isSuperAdmin && targetOrgId && targetOrgId !== user.orgId
      ? targetOrgId
      : user.orgId!;

  const [payments, planRows] = await Promise.all([
    getOrgPaymentHistory(orgId),
    prisma.plan.findMany({ select: { key: true, name: true } }),
  ]);
  const planNames = Object.fromEntries(planRows.map((p) => [p.key, p.name]));

  const formatted = payments.map((p) => ({
    ...p,
    planName: (p.planKey && planNames[p.planKey]) || p.planKey,
  }));

  return NextResponse.json({
    currentOrgId: orgId,
    isSuperAdmin,
    payments: formatted,
  });
}
