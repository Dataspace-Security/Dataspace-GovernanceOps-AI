import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { draftFromText } from "@/lib/regwatch-ingest";
import { writeAudit } from "@/lib/audit";

// Super-Admin ingestion: paste/fetch a regulator update → AI drafts a summary +
// suggested impacted controls → a RegulatoryUpdate is created with status "draft"
// for human review before publishing. Idempotent enough for re-runs (matched by
// framework+title like the seed).

const schema = z.object({
  frameworkKey: z.string().min(1),
  source: z.enum(["dpdp", "rbi", "sebi", "certin", "iso", "pci"]),
  title: z.string().min(3),
  text: z.string().min(10),
  publishedAt: z.string().optional(),
});

export async function POST(req: Request) {
  const auth = await requireAdminApi("SUPER_ADMIN");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const admin = auth.user;
  const parsed = schema.safeParse(await req.json().catch(() => null));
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

  const draft = await draftFromText({
    title: d.title,
    source: d.source,
    text: d.text,
  });

  const controls = await prisma.universalControl.findMany({
    where: { code: { in: draft.impactedControlCodes } },
    select: { id: true },
  });

  const created = await prisma.regulatoryUpdate.create({
    data: {
      frameworkId: framework.id,
      source: d.source,
      title: d.title,
      summary: draft.summary,
      publishedAt: d.publishedAt ? new Date(d.publishedAt) : new Date(),
      status: "draft",
      impactedControls: { connect: controls.map((c) => ({ id: c.id })) },
    },
    select: { id: true },
  });

  await writeAudit(admin.id, "admin.regwatch.ingest", created.id, {
    framework: d.frameworkKey,
    aiGenerated: draft.aiGenerated,
    impacted: controls.length,
  });

  return NextResponse.json({
    id: created.id,
    summary: draft.summary,
    impactedControlCodes: draft.impactedControlCodes,
    aiGenerated: draft.aiGenerated,
  });
}
