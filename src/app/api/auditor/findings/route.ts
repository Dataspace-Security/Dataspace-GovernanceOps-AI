import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authorizeAuditorFramework } from "@/lib/auditor";
import { FINDING_SEVERITIES } from "@/lib/auditor/findings-types";
import { writeAudit } from "@/lib/audit";

const createSchema = z.object({
  framework: z.string().min(1),
  controlCode: z.string().trim().max(64).optional().nullable(),
  severity: z.enum(FINDING_SEVERITIES).default("medium"),
  title: z.string().trim().min(1).max(200),
  detail: z.string().trim().min(1).max(5000),
});

/** Create an audit finding. Auditor-only, scoped to a framework they hold. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const { framework, controlCode, severity, title, detail } = parsed.data;

  const auth = await authorizeAuditorFramework(framework);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const finding = await prisma.auditFinding.create({
    data: {
      orgId: auth.orgId,
      framework,
      controlCode: controlCode || null,
      authorId: auth.user.id,
      severity,
      status: "open",
      title,
      detail,
    },
  });
  await writeAudit(auth.user.id, "auditor.finding.create", finding.id, {
    orgId: auth.orgId,
    framework,
    controlCode: controlCode || null,
    severity,
  });
  return NextResponse.json({ ok: true, id: finding.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
