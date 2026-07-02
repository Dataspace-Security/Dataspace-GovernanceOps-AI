import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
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
    "note",
  ]),
  note: z.string().max(4000).optional(),
});

/** Advance a DPR through its workflow (Admin/DPO), writing an audit event. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser();
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { action, note } = parsed.data;

  const existing = await prisma.dsrRequest.findUnique({ where: { id } });
  if (!existing || existing.orgId !== user.orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const closes = action === "resolve" || action === "reject";
  if (action !== "note") {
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
    }
  }

  await prisma.dsrEvent.create({
    data: { requestId: id, action, note, actorId: user.id },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: `dpr.${action}`, target: id },
  });

  return NextResponse.json({ ok: true });
}
