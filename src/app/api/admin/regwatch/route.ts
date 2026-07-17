import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";

// Super-Admin management of the Regulatory Watch feed. Updates are tagged to the
// universal controls they impact (by code), which drives org-side impact alerts.
// All mutations are audited.

const createSchema = z.object({
  frameworkKey: z.string().min(1),
  source: z.enum(["dpdp", "rbi", "sebi", "certin", "iso", "pci"]),
  title: z.string().min(3),
  summary: z.string().min(3),
  publishedAt: z.string().min(8), // YYYY-MM-DD
  impactedControlCodes: z.array(z.string()).default([]),
});

const patchSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["draft", "new", "reviewed", "actioned"]),
});

export async function POST(req: Request) {
  const auth = await requireAdminApi("SUPER_ADMIN");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const admin = auth.user;
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const d = parsed.data;

  const framework = await prisma.framework.findUnique({
    where: { key: d.frameworkKey },
    select: { id: true },
  });
  if (!framework) {
    return NextResponse.json({ error: "Unknown framework" }, { status: 404 });
  }
  const controls = await prisma.universalControl.findMany({
    where: { code: { in: d.impactedControlCodes } },
    select: { id: true },
  });

  const created = await prisma.regulatoryUpdate.create({
    data: {
      frameworkId: framework.id,
      source: d.source,
      title: d.title,
      summary: d.summary,
      publishedAt: new Date(d.publishedAt),
      status: "new",
      impactedControls: { connect: controls.map((c) => ({ id: c.id })) },
    },
    select: { id: true },
  });
  await writeAudit(admin.id, "admin.regwatch.create", created.id, {
    framework: d.frameworkKey,
    impacted: controls.length,
  });
  return NextResponse.json({ id: created.id });
}

export async function PATCH(req: Request) {
  const auth = await requireAdminApi("SUPER_ADMIN");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const admin = auth.user;
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const existing = await prisma.regulatoryUpdate.findUnique({
    where: { id: parsed.data.id },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const updated = await prisma.regulatoryUpdate.update({
    where: { id: parsed.data.id },
    data: { status: parsed.data.status },
    select: { id: true, status: true },
  });
  await writeAudit(admin.id, "admin.regwatch.status", updated.id, {
    status: updated.status,
  });
  return NextResponse.json(updated);
}
