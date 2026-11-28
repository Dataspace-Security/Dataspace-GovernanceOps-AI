import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { onConsentWithdrawn } from "@/lib/consent/erasure-hook";
import type { DsrStatus } from "@prisma/client";

const ACTIONS = {
  acknowledge: "acknowledged",
  start: "in_progress",
  resolve: "resolved",
  reject: "rejected",
  escalate: "escalated",
} as const satisfies Record<string, DsrStatus>;

const schema = z.object({
  action: z.enum([
    "acknowledge",
    "start",
    "resolve",
    "reject",
    "escalate",
    "escalate_dpb",
    "note",
  ]),
  note: z.string().max(4000).optional(),
  // S46-3: the DPB matter/diary reference, captured in its own field (not the
  // free-text timeline note) so it stays authoritative and re-editable.
  dpbReference: z.string().max(200).optional(),
});

/** Advance a DPR through its workflow (Admin/DPO), writing an audit event. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { action, note, dpbReference } = parsed.data;

  const existing = await prisma.dsrRequest.findUnique({ where: { id } });
  if (!existing || existing.orgId !== user.orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // S46-3 — §13: record the escalation of an exhausted grievance to the Data
  // Protection Board. Grievance-only. The Board reference has its own field so
  // a later call can update it without disturbing the timeline note.
  if (action === "escalate_dpb") {
    if (existing.type !== "grievance") {
      return NextResponse.json(
        { error: "Only grievances escalate to the DPB" },
        { status: 422 },
      );
    }
    const ref = dpbReference?.trim();
    await prisma.dsrRequest.update({
      where: { id },
      data: {
        status: "escalated",
        // §13: escalation typically follows a closed-unresolved grievance —
        // reopen it so status/closedAt stay consistent, and keep the FIRST
        // escalation date (a later call only updates the Board reference).
        closedAt: null,
        dpbEscalatedAt: existing.dpbEscalatedAt ?? new Date(),
        dpbReference: ref || existing.dpbReference,
      },
    });
  }

  const closes = action === "resolve" || action === "reject";
  if (action !== "note" && action !== "escalate_dpb") {
    await prisma.dsrRequest.update({
      where: { id },
      data: {
        status: ACTIONS[action],
        resolutionNote: closes ? (note ?? existing.resolutionNote) : undefined,
        closedAt: closes ? new Date() : null,
      },
    });
  }

  // Tie a resolved consent-withdrawal request into the consent ledger:
  // append a withdrawal entry for the principal across all active purposes.
  if (action === "resolve" && existing.type === "consent_withdrawal") {
    const purposes = await prisma.consentPurposeDef.findMany({
      where: { orgId: user.orgId, active: true },
      select: { id: true },
    });
    if (purposes.length) {
      await prisma.consentEntry.createMany({
        data: purposes.map((p) => ({
          orgId: user.orgId!,
          purposeId: p.id,
          subjectRef: existing.principalEmail,
          granted: false,
          source: "import",
        })),
      });
      // S46-2: all purposes were just withdrawn — evaluate the erasure
      // follow-up per purpose so purpose-scoped legal holds are honoured; the
      // hook's per-subject idempotency keeps this to at most one open request.
      // verified: the withdrawal came via an identity-checked DPR.
      try {
        for (const p of purposes) {
          await onConsentWithdrawn(user.orgId, existing.principalEmail, p.id, {
            verified: true,
          });
        }
      } catch (e) {
        console.error("consent-withdrawal erasure hook failed", e);
      }
    }
  }

  await prisma.dsrEvent.create({
    data: { requestId: id, action, note, actorId: user.id },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: `dpr.${action}`, target: id },
  });

  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
