import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";

/**
 * Independent data-audit register (§10(2)(b)/(c); SDF). Admin + org, audited,
 * IDOR-safe. Dates are optional ISO strings parsed server-side.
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

const STATUSES = ["planned", "in_progress", "completed"] as const;
const dateStr = z.string().min(4).max(40).optional().nullable();

const createSchema = z.object({
  auditor: z.string().min(1).max(200),
  scope: z.string().max(2000).optional().nullable(),
  status: z.enum(STATUSES).default("planned"),
  periodStart: dateStr,
  periodEnd: dateStr,
  conductedAt: dateStr,
  findings: z.number().int().min(0).max(100000).optional().nullable(),
  reportRef: z.string().max(500).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
});

/** Parse an optional ISO date string to a Date, or null. Throws on garbage. */
function toDate(s: string | null | undefined): Date | null {
  if (!s) return null;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) throw new Error("bad date");
  return d;
}

export async function POST(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const d = parsed.data;
  let dates;
  try {
    dates = {
      periodStart: toDate(d.periodStart),
      periodEnd: toDate(d.periodEnd),
      conductedAt: toDate(d.conductedAt),
    };
  } catch {
    return NextResponse.json({ error: "Invalid date" }, { status: 422 });
  }
  const created = await prisma.dataAudit.create({
    data: {
      orgId: user.orgId!,
      auditor: d.auditor.trim(),
      scope: d.scope?.trim() || null,
      status: d.status,
      findings: d.findings ?? null,
      reportRef: d.reportRef?.trim() || null,
      notes: d.notes?.trim() || null,
      ...dates,
    },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "data-audit.create", target: created.id },
  });
  return NextResponse.json({ ok: true, id: created.id });
}

const patchSchema = createSchema.partial();

export async function PATCH(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const existing = await prisma.dataAudit.findFirst({
    where: { id, orgId: user.orgId! },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const d = parsed.data;
  const dates: Record<string, Date | null> = {};
  try {
    if (d.periodStart !== undefined) dates.periodStart = toDate(d.periodStart);
    if (d.periodEnd !== undefined) dates.periodEnd = toDate(d.periodEnd);
    if (d.conductedAt !== undefined) dates.conductedAt = toDate(d.conductedAt);
  } catch {
    return NextResponse.json({ error: "Invalid date" }, { status: 422 });
  }
  await prisma.dataAudit.update({
    where: { id },
    data: {
      auditor: d.auditor?.trim() || existing.auditor,
      scope: d.scope === undefined ? existing.scope : d.scope?.trim() || null,
      status: d.status ?? existing.status,
      findings: d.findings === undefined ? existing.findings : d.findings,
      reportRef:
        d.reportRef === undefined
          ? existing.reportRef
          : d.reportRef?.trim() || null,
      notes: d.notes === undefined ? existing.notes : d.notes?.trim() || null,
      ...dates,
    },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "data-audit.update", target: id },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const existing = await prisma.dataAudit.findFirst({
    where: { id, orgId: user.orgId! },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.dataAudit.delete({ where: { id } });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "data-audit.delete", target: id },
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
