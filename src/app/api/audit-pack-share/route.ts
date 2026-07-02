import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { hasPlanFeature } from "@/lib/billing";
import {
  DEFAULT_SHARE_DAYS,
  expiryFromNow,
} from "@/lib/compliance/audit-pack-share";

const FRAMEWORKS = ["dpdp", "sebi_cscrf"] as const;

const newToken = () => randomUUID().replace(/-/g, "");

async function requireAdmin() {
  const user = await requireUser();
  if (!user.orgId || !hasRole(user.role, "ADMIN")) return null;
  return user as typeof user & { orgId: string };
}

/** List the org's audit-pack share links (Admin). */
export async function GET() {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const shares = await prisma.auditPackShare.findMany({
    where: { orgId: user.orgId },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ shares });
}

const createSchema = z.object({
  label: z.string().trim().min(1).max(80).default("Audit pack"),
  framework: z.enum(FRAMEWORKS).nullable().default(null),
  expiresInDays: z.number().int().positive().max(365).nullable().optional(),
});

/** Create a new public share link (Admin, audited). */
export async function POST(req: Request) {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  // Sharing the Audit Pack is a paid (governance) feature — gate it here, since
  // the public token route can't (no session). Mirrors the .pdf/.zip routes.
  if (!(await hasPlanFeature(user.orgId, "governance"))) {
    return NextResponse.json({ error: "Upgrade required" }, { status: 403 });
  }

  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { label, framework, expiresInDays } = parsed.data;

  const share = await prisma.auditPackShare.create({
    data: {
      orgId: user.orgId,
      label,
      framework,
      token: newToken(),
      enabled: true,
      expiresAt:
        expiresInDays === null
          ? null
          : expiryFromNow(expiresInDays ?? DEFAULT_SHARE_DAYS),
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "audit-pack-share.create",
      target: share.id,
    },
  });
  return NextResponse.json({ ok: true, share });
}

const patchSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["enable", "disable", "rotate"]),
});

/** Enable / disable / rotate-token a share (Admin, audited). */
export async function PATCH(req: Request) {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { id, action } = parsed.data;

  // Re-exposing a share (enable/rotate) requires the paid governance feature;
  // disable is always allowed so a downgraded org can still revoke access.
  if (
    (action === "enable" || action === "rotate") &&
    !(await hasPlanFeature(user.orgId, "governance"))
  ) {
    return NextResponse.json({ error: "Upgrade required" }, { status: 403 });
  }

  const existing = await prisma.auditPackShare.findFirst({
    where: { id, orgId: user.orgId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const data =
    action === "enable"
      ? { enabled: true }
      : action === "disable"
        ? { enabled: false }
        : // rotate: new token, re-enable, reset the default expiry window
          {
            token: newToken(),
            enabled: true,
            expiresAt: expiryFromNow(DEFAULT_SHARE_DAYS),
            lastAccessedAt: null,
          };

  const share = await prisma.auditPackShare.update({ where: { id }, data });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: `audit-pack-share.${action}`,
      target: id,
    },
  });
  return NextResponse.json({ ok: true, share });
}

/** Revoke (delete) a share permanently (Admin, audited). */
export async function DELETE(req: Request) {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id)
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });

  const existing = await prisma.auditPackShare.findFirst({
    where: { id, orgId: user.orgId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.auditPackShare.delete({ where: { id } });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "audit-pack-share.revoke",
      target: id,
    },
  });
  return NextResponse.json({ ok: true });
}
