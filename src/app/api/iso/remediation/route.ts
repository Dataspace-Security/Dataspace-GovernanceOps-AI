import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { getIsoWorkspace } from "@/lib/iso/queries";
import { ISO_27001_ANNEX_A } from "@/lib/iso/catalog";
import { seedCandidates, REMEDIATION_PRIORITIES } from "@/lib/iso/remediation";
import { writeAudit } from "@/lib/audit";

const ANNEX_TITLE = new Map(ISO_27001_ANNEX_A.map((c) => [c.code, c.title]));

const manualSchema = z.object({
  title: z.string().trim().min(1).max(300),
  detail: z.string().trim().max(2000).optional().nullable(),
  ownerRole: z.string().trim().max(120).optional().nullable(),
  controlCode: z.string().trim().max(16).optional().nullable(),
  priority: z.enum(REMEDIATION_PRIORITIES).default("medium"),
  dueDate: z.string().datetime().optional().nullable(),
});

const bodySchema = z.union([
  z.object({ action: z.literal("seed") }),
  manualSchema,
]);

/**
 * Remediation backlog. POST {action:"seed"} derives tasks from the live ISMS
 * gaps (Stage 1/2 blockers, applicable-but-unimplemented Annex A controls, open
 * nonconformities) and inserts the ones not already present. Any other POST
 * creates a manual task. Gated to iso_27001; org-scoped; audited.
 */
export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }

  // ── Seed from gaps ──
  if ("action" in parsed.data) {
    const [w, soaRows, internalNc, externalNc] = await Promise.all([
      getIsoWorkspace(orgId),
      prisma.isoSoaEntry.findMany({
        where: { orgId, applicable: true, status: { not: "implemented" } },
        select: { controlCode: true, status: true },
        take: 60,
      }),
      prisma.isoAuditFinding.findMany({
        where: { audit: { orgId }, status: { notIn: ["verified", "closed"] } },
        select: { id: true, description: true, type: true },
        take: 60,
      }),
      prisma.auditFinding.findMany({
        where: { orgId, framework: "iso_27001", status: { not: "resolved" } },
        select: { id: true, title: true, severity: true },
        take: 60,
      }),
    ]);
    const candidates = seedCandidates({
      stage1Blockers: w.stage1.items
        .filter((i) => i.status === "fail")
        .map((i) => ({ key: i.key, label: i.label })),
      stage2Blockers: w.stage2.items
        .filter((i) => i.status === "fail")
        .map((i) => ({ key: i.key, label: i.label })),
      soaGaps: soaRows
        .filter((r) => r.status !== "not_applicable")
        .map((r) => ({
          code: r.controlCode,
          title: ANNEX_TITLE.get(r.controlCode) ?? r.controlCode,
        })),
      nonconformities: [
        ...internalNc.map((f) => ({
          id: f.id,
          title: f.description,
          severity: f.type,
        })),
        ...externalNc.map((f) => ({
          id: f.id,
          title: f.title,
          severity: f.severity,
        })),
      ],
    });
    const res = await prisma.isoRemediationTask.createMany({
      data: candidates.map((c) => ({
        orgId,
        title: c.title,
        detail: c.detail,
        source: c.source,
        sourceRef: c.sourceRef,
        controlCode: c.controlCode,
        priority: c.priority,
      })),
      skipDuplicates: true,
    });
    await writeAudit(user.id, "iso.remediation.seed", orgId, {
      orgId,
      created: res.count,
    });
    return NextResponse.json({ created: res.count }, { status: 201 });
  }

  // ── Manual task ──
  const d = parsed.data;
  const task = await prisma.isoRemediationTask.create({
    data: {
      orgId,
      title: d.title,
      detail: d.detail || null,
      source: "manual",
      ownerRole: d.ownerRole || null,
      controlCode: d.controlCode || null,
      priority: d.priority,
      dueDate: d.dueDate ? new Date(d.dueDate) : null,
    },
  });
  await writeAudit(user.id, "iso.remediation.create", task.id, { orgId });
  return NextResponse.json({ ok: true, id: task.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
