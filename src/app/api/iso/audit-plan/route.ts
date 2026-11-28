import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { writeAudit } from "@/lib/audit";
import { getIsoWorkspace } from "@/lib/iso/queries";
import { draftAuditPlan } from "@/lib/iso/ai";
import { ISO_STAGE2_QUESTIONS } from "@/content/iso-stage2-questions";
import { simulatorScore } from "@/lib/iso/audit-sim";

export const dynamic = "force-dynamic";

const generateSchema = z.object({
  action: z.literal("generate"),
  year: z.number().int().min(2000).max(2100).optional(),
});

const acceptSchema = z.object({
  action: z.literal("accept"),
  year: z.number().int().min(2000).max(2100),
  audits: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        scope: z.string().trim().min(1).max(2000),
        criteria: z.string().trim().max(1000).optional().nullable(),
        scheduledDate: z.string().trim().max(40).optional().nullable(),
      }),
    )
    .min(1)
    .max(16),
});

const bodySchema = z.union([generateSchema, acceptSchema]);

/** Gather the live ISMS signals that ground the programme. */
async function planInputs(orgId: string, year: number) {
  const [ws, simRows] = await Promise.all([
    getIsoWorkspace(orgId),
    prisma.isoAuditSimResponse.findMany({
      where: { orgId },
      select: { questionId: true, status: true },
    }),
  ]);
  const sim = simulatorScore(simRows, ISO_STAGE2_QUESTIONS);
  return {
    year,
    clausePct: ws.clausePct,
    themeCoverage: ws.soa.byTheme.map((t) => ({
      label: t.label,
      implementedPct:
        t.applicable > 0 ? Math.round((t.implemented / t.applicable) * 100) : 0,
    })),
    openNonconformities: ws.openNonconformities,
    mockWeakAreas: sim.started ? sim.weakest.map((w) => w.label) : [],
  };
}

export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const body = parsed.data;
  const currentYear = new Date().getUTCFullYear();

  if (body.action === "generate") {
    const year = body.year ?? currentYear;
    const input = await planInputs(orgId, year);
    const { plan, ai } = await draftAuditPlan(input);
    await writeAudit(user.id, "iso.audit_plan.generate", orgId, {
      orgId,
      year,
    });
    return NextResponse.json({ plan, ai });
  }

  // accept → create the planned audits under the year's programme (idempotent
  // by title within the year).
  const { year, audits } = body;
  let program = await prisma.isoAuditProgram.findFirst({
    where: { orgId, year },
    select: { id: true },
  });
  if (!program) {
    program = await prisma.isoAuditProgram.create({
      data: {
        orgId,
        year,
        objective: `Internal audit programme ${year} — verify ISMS conformity and effectiveness (clause 9.2).`,
      },
      select: { id: true },
    });
  }
  const existing = await prisma.isoAudit.findMany({
    where: { orgId, programId: program.id },
    select: { title: true },
  });
  const seen = new Set(existing.map((a) => a.title.trim().toLowerCase()));
  const fresh = audits.filter((a) => !seen.has(a.title.trim().toLowerCase()));
  if (fresh.length > 0) {
    await prisma.isoAudit.createMany({
      data: fresh.map((a) => ({
        orgId,
        programId: program.id,
        title: a.title,
        scope: a.scope,
        criteria: a.criteria || null,
        scheduledDate: a.scheduledDate ? new Date(a.scheduledDate) : null,
      })),
    });
  }
  await writeAudit(user.id, "iso.audit_plan.accept", orgId, {
    orgId,
    year,
    created: fresh.length,
  });
  return NextResponse.json(
    { ok: true, created: fresh.length },
    { status: 201 },
  );
import { hasPlanFeature } from "@/lib/billing";
}
