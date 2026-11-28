import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { encryptSecret } from "@/lib/crypto";

/**
 * Consent Manager connection config (§6; CM). Admin + org, audited. The shared
 * HMAC secret is encrypted at rest (lib/crypto) and never returned. POST upserts
 * the config and mints a stable webhook routing token; DELETE clears the secret.
 */
async function requireAdminOrg() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) return null;
  return user;
}

const schema = z.object({
  provider: z.string().max(160).optional().nullable(),
  endpointUrl: z
    .string()
    .url()
    .max(500)
    .optional()
    .nullable()
    .or(z.literal("")),
  // Optional: only updates the stored secret when a non-empty value is sent.
  secret: z.string().max(400).optional().nullable(),
  enabled: z.boolean().optional(),
});

export async function POST(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const orgId = user.orgId!;
  const d = parsed.data;
  const provider = d.provider?.trim() || null;
  const endpointUrl = d.endpointUrl?.trim() || null;
  const secret = d.secret?.trim();

  const existing = await prisma.consentManagerConfig.findUnique({
    where: { orgId },
    select: { id: true, webhookToken: true },
  });

  const data: {
    provider: string | null;
    endpointUrl: string | null;
    enabled?: boolean;
    secretEnc?: string;
  } = { provider, endpointUrl };
  if (typeof d.enabled === "boolean") data.enabled = d.enabled;
  if (secret) data.secretEnc = encryptSecret(secret);

  if (existing) {
    await prisma.consentManagerConfig.update({
      where: { orgId },
      data: {
        ...data,
        webhookToken: existing.webhookToken ?? randomUUID().replace(/-/g, ""),
      },
    });
  } else {
    await prisma.consentManagerConfig.create({
      data: {
        orgId,
        ...data,
        webhookToken: randomUUID().replace(/-/g, ""),
      },
    });
  }
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "consent-manager.config", target: orgId },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const orgId = user.orgId!;
  const existing = await prisma.consentManagerConfig.findUnique({
    where: { orgId },
    select: { id: true },
  });
  if (!existing)
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  // Clear the secret and disable; keep the event ledger and routing token.
  await prisma.consentManagerConfig.update({
    where: { orgId },
    data: { secretEnc: null, enabled: false },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "consent-manager.clear-secret",
      target: orgId,
    },
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
