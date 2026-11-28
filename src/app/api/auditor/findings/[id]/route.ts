import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { authorizeAuditorFramework } from "@/lib/auditor";
import { canManageFinding } from "@/lib/auditor-rbac";
import {
  FINDING_SEVERITIES,
  FINDING_STATUSES,
} from "@/lib/auditor/findings-types";
import { writeAudit } from "@/lib/audit";

const patchSchema = z.object({
  severity: z.enum(FINDING_SEVERITIES).optional(),
  status: z.enum(FINDING_STATUSES).optional(),
  title: z.string().trim().min(1).max(200).optional(),
  detail: z.string().trim().min(1).max(5000).optional(),
  controlCode: z.string().trim().max(64).optional().nullable(),
});

/** Resolve the finding + assert the caller may manage it (author/super-admin)
 *  AND still holds the framework scope. Returns the finding or an error tuple. */
async function authorizeManage(id: string) {
  const user = await requireUser();
  const finding = await prisma.auditFinding.findUnique({ where: { id } });
  if (!finding) return { error: "Not found", status: 404 } as const;
  if (!canManageFinding(user.role, user.id, finding.authorId)) {
    return { error: "Forbidden", status: 403 } as const;
  }
  // Re-check the framework scope so a revoked auditor can't keep editing.
  const scope = await authorizeAuditorFramework(finding.framework);
  if ("error" in scope)
    return { error: scope.error, status: scope.status } as const;
  // The finding must belong to the auditor's own org.
  if (finding.orgId !== scope.orgId) {
    return { error: "Forbidden", status: 403 } as const;
  }
  return { user, finding } as const;
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const auth = await authorizeManage(id);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const data = parsed.data;
  await prisma.auditFinding.update({
    where: { id },
    data: {
      ...(data.severity ? { severity: data.severity } : {}),
      ...(data.status ? { status: data.status } : {}),
      ...(data.title ? { title: data.title } : {}),
      ...(data.detail ? { detail: data.detail } : {}),
      ...(data.controlCode !== undefined
        ? { controlCode: data.controlCode || null }
        : {}),
    },
  });
  await writeAudit(auth.user.id, "auditor.finding.update", id, {
    orgId: auth.finding.orgId,
    framework: auth.finding.framework,
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await authorizeManage(id);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  await prisma.auditFinding.delete({ where: { id } });
  await writeAudit(auth.user.id, "auditor.finding.delete", id, {
    orgId: auth.finding.orgId,
    framework: auth.finding.framework,
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
