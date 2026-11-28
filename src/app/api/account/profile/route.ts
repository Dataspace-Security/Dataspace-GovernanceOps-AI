import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { normalizeCustomerPhone } from "@/lib/payments/customer-phone";
import { validateOrgName } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const schema = z.object({
  name: z.string().min(1).max(120).optional(),
  locale: z.enum(["en", "hi"]).optional(),
  themePref: z.string().max(20).optional(),
  layoutPref: z.string().max(20).optional(),
  orgName: z.string().trim().min(1).max(160).optional(),
  billingPhone: z.string().trim().min(7).max(20).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const row = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      name: true,
      email: true,
      role: true,
      orgId: true,
      org: { select: { name: true, billingPhone: true } },
    },
  });
  return NextResponse.json({
    name: row?.name ?? null,
    email: row?.email ?? null,
    role: row?.role ?? null,
    orgId: row?.orgId ?? null,
    orgName: row?.org?.name ?? null,
    billingPhone: row?.org?.billingPhone ?? null,
  });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }

  const { orgName, billingPhone, ...userData } = parsed.data;
  if (
    (orgName !== undefined || billingPhone !== undefined) &&
    (!user.orgId || !hasRole(user.role, "ADMIN"))
  ) {
    return NextResponse.json(
      { error: "Only organisation admins can update billing details" },
      { status: 403 },
    );
  }
  if (billingPhone !== undefined && !normalizeCustomerPhone(billingPhone)) {
    return NextResponse.json(
      { error: "A valid mobile number is required" },
      { status: 422 },
    );
  }
  if (orgName !== undefined) {
    const orgError = validateOrgName(orgName);
    if (orgError)
      return NextResponse.json({ error: orgError }, { status: 422 });
  }
  await prisma.user.update({
    where: { id: user.id },
    data: userData,
  });
  if (user.orgId && (orgName !== undefined || billingPhone !== undefined)) {
    await prisma.organization.update({
      where: { id: user.orgId },
      data: {
        ...(orgName !== undefined ? { name: orgName.trim() } : {}),
        ...(billingPhone !== undefined
          ? { billingPhone: normalizeCustomerPhone(billingPhone) }
          : {}),
      },
    });
  }

  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
