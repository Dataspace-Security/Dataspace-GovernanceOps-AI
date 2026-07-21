import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, ForbiddenError } from "@/lib/session";
import { paymentsEnabled } from "@/lib/razorpay";
import { grantFrameworkEntitlement } from "@/lib/entitlements";
import { getFrameworkProduct } from "@/lib/framework-catalog";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  frameworkKey: z.string().min(1),
  mode: z.enum(["buy", "trial"]).default("buy"),
});

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Buy or trial a framework (Sprint 40, S40-3). Annual subscription only — a
 * purchase grants a 1-year entitlement; a trial grants `trialDays`. With live
 * Razorpay this would create a hosted subscription and fulfil via webhook;
 * without keys (this env) it grants immediately — the codebase's dev-activation
 * philosophy (mirrors /api/billing/subscribe).
 */
export async function POST(req: Request) {
  let user;
  try {
    user = await requireRole("ADMIN");
  } catch (e) {
    if (e instanceof ForbiddenError) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    throw e;
  }
  if (!user.orgId) {
    return NextResponse.json({ error: "No organisation" }, { status: 400 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { frameworkKey, mode } = parsed.data;

  const product = getFrameworkProduct(frameworkKey);
  if (!product || product.planGranted) {
    return NextResponse.json(
      { error: "Framework not available for purchase" },
      { status: 404 },
    );
  }
  if (mode === "trial" && product.trialDays <= 0) {
    return NextResponse.json(
      { error: "No trial for this framework" },
      { status: 422 },
    );
  }

  const now = Date.now();
  const expiresAt =
    mode === "trial"
      ? new Date(now + product.trialDays * DAY_MS)
      : new Date(now + 365 * DAY_MS);

  await grantFrameworkEntitlement(
    user.orgId,
    frameworkKey,
    mode === "trial" ? "trial" : "purchase",
    expiresAt,
    mode === "trial" ? "trialing" : "active",
  );

  const useRazorpay = paymentsEnabled && mode === "buy" && product.priceInr > 0;
  await writeAudit(
    user.id,
    "framework.checkout",
    `${user.orgId}:${frameworkKey}`,
    {
      mode,
      priceInr: product.priceInr,
      fulfilment: useRazorpay ? "razorpay-pending" : "dev",
    },
  );

  return NextResponse.json({
    ok: true,
    frameworkKey,
    mode,
    expiresAt: expiresAt.toISOString(),
    devActivated: !useRazorpay,
    shortUrl: null, // Razorpay hosted page when fully wired
  });
}
