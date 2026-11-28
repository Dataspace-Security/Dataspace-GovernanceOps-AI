import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import {
  ISO_MEASURE_CADENCES,
  ISO_MEASURE_STATUSES,
} from "@/lib/iso/monitoring";
import { writeAudit } from "@/lib/audit";

const schema = z.object({
  name: z.string().trim().min(1).max(300),
  method: z.string().trim().max(2000).optional().nullable(),
  cadence: z.enum(ISO_MEASURE_CADENCES).default("monthly"),
  monitorRole: z.string().trim().max(120).optional().nullable(),
  analysisCadence: z.enum(ISO_MEASURE_CADENCES).optional().nullable(),
  analysisRole: z.string().trim().max(120).optional().nullable(),
  target: z.string().trim().max(200).optional().nullable(),
  lastResult: z.string().trim().max(500).optional().nullable(),
  controlCodes: z.array(z.string().max(16)).max(93).default([]),
  status: z.enum(ISO_MEASURE_STATUSES).default("active"),
});

export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const d = parsed.data;
  // Recording a result IS the measurement event, so the timestamp is stamped
  // server-side (clause 9.1) and can't be spoofed by the client.
  const hasResult = !!(d.lastResult ?? "").trim();
  const measure = await prisma.isoMeasure.create({
    data: {
      orgId,
      name: d.name,
      method: d.method || null,
      cadence: d.cadence,
      monitorRole: d.monitorRole || null,
      analysisCadence: d.analysisCadence || null,
      analysisRole: d.analysisRole || null,
      target: d.target || null,
      lastResult: hasResult ? d.lastResult! : null,
      lastMeasuredAt: hasResult ? new Date() : null,
      controlCodes: d.controlCodes,
      status: d.status,
    },
  });
  await writeAudit(user.id, "iso.measure.create", measure.id, { orgId });
  return NextResponse.json({ ok: true, id: measure.id }, { status: 201 });
import { hasPlanFeature } from "@/lib/billing";
}
