import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import {
  renderBreachNotice,
  dispatchTransition,
} from "@/lib/governance/breach";

/**
 * Breach-notification artifacts (BRN, DPDP §8(6)). Generate a Board intimation
 * or affected-principal notice for an incident (templated server-side), review
 * (draft → approved), then dispatch — which stamps the incident's notified-at.
 * Admin + org, audited, IDOR-safe.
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

/**
 * Re-derive the incident's statutory notified-at for a kind from its dispatched
 * notices — the EARLIEST dispatch wins, and the stamp is cleared when none
 * remain dispatched. This keeps the §8(6) timestamp truthful when a notice is
 * reverted/deleted or when several notices of the same kind exist (vs. naively
 * stamping/overwriting on each dispatch).
 */
async function syncIncidentNotifiedAt(
  incidentId: string,
  kind: "board" | "principal",
) {
  const earliest = await prisma.breachNotice.findFirst({
    where: {
      incidentId,
      kind,
      status: "dispatched",
      dispatchedAt: { not: null },
    },
    orderBy: { dispatchedAt: "asc" },
    select: { dispatchedAt: true },
  });
  await prisma.incident.update({
    where: { id: incidentId },
    data:
      kind === "board"
        ? { boardNotifiedAt: earliest?.dispatchedAt ?? null }
        : { principalsNotifiedAt: earliest?.dispatchedAt ?? null },
  });
}

const createSchema = z.object({
  incidentId: z.string().min(1).max(60),
  kind: z.enum(["board", "principal"]),
  subject: z.string().max(300).optional().nullable(),
  body: z.string().max(20000).optional().nullable(),
  recipients: z.string().max(2000).optional().nullable(),
});

export async function POST(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const d = parsed.data;

  // The incident must belong to this org (IDOR-safe).
  const inc = await prisma.incident.findFirst({
    where: { id: d.incidentId, orgId: user.orgId! },
  });
  if (!inc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Template the text when the caller didn't supply edited content.
  const tpl = renderBreachNotice(
    {
      title: inc.title,
      type: inc.type,
      severity: inc.severity,
      dataCategories: inc.dataCategories,
      affectedCount: inc.affectedCount,
      description: inc.description,
      discoveredAt: inc.discoveredAt,
    },
    d.kind,
  );
  const created = await prisma.breachNotice.create({
    data: {
      orgId: user.orgId!,
      incidentId: inc.id,
      kind: d.kind,
      subject: d.subject?.trim() || tpl.subject,
      body: d.body?.trim() || tpl.body,
      recipients: d.recipients?.trim() || null,
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: `breach-notice.create.${d.kind}`,
      target: created.id,
    },
  });
  return NextResponse.json({ ok: true, id: created.id });
}

const patchSchema = z.object({
  status: z.enum(["draft", "approved", "dispatched"]).optional(),
  subject: z.string().max(300).optional(),
  body: z.string().max(20000).optional(),
  recipients: z.string().max(2000).optional().nullable(),
});

export async function PATCH(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const existing = await prisma.breachNotice.findFirst({
    where: { id, orgId: user.orgId! },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const d = parsed.data;
  const nextStatus = d.status ?? existing.status;
  const { dispatchedAt, resync } = dispatchTransition(
    existing.status,
    nextStatus,
    existing.dispatchedAt,
    new Date(),
  );

  await prisma.breachNotice.update({
    where: { id },
    data: {
      status: nextStatus,
      subject: d.subject?.trim() || existing.subject,
      body: d.body?.trim() || existing.body,
      recipients:
        d.recipients === undefined
          ? existing.recipients
          : d.recipients?.trim() || null,
      dispatchedAt,
    },
  });

  // Whenever this notice's dispatch state changed, re-derive the incident's
  // notified-at from whatever notices remain dispatched (truthful on revert).
  if (resync) {
    await syncIncidentNotifiedAt(existing.incidentId, existing.kind);
  }
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: `breach-notice.${d.status ?? "update"}`,
      target: id,
    },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const existing = await prisma.breachNotice.findFirst({
    where: { id, orgId: user.orgId! },
    select: { id: true, incidentId: true, kind: true, status: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.breachNotice.delete({ where: { id } });
  // Removing a dispatched notice may change the incident's notified-at.
  if (existing.status === "dispatched") {
    await syncIncidentNotifiedAt(existing.incidentId, existing.kind);
  }
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "breach-notice.delete", target: id },
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
