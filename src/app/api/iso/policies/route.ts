import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { isoPolicyByKey } from "@/content/iso-policy-catalog";
import {
  getIsoPolicyRegister,
  draftIsoPolicyContent,
  ensureDisclaimer,
} from "@/lib/iso/policy-register";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** The ISMS policy library: canonical catalog ⨝ this org's documents. */
export async function GET() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json(await getIsoPolicyRegister(orgId));
}

const postSchema = z.object({
  key: z.string().min(1),
  /** When provided, the document is saved as an authored/uploaded body;
   *  otherwise it is generated (AI when configured, grounded rule draft else). */
  content: z.string().trim().max(20000).optional(),
});

export async function POST(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = postSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const { key, content } = parsed.data;
  const entry = isoPolicyByKey.get(key);
  if (!entry) {
    return NextResponse.json({ error: "Unknown policy" }, { status: 404 });
  }

  const existing = await prisma.isoPolicyDocument.findUnique({
    where: { orgId_policyKey: { orgId, policyKey: key } },
  });

  let body: string;
  let source: "generated" | "uploaded";
  let generatedMode: string | null;
  if (content && content.trim()) {
    body = ensureDisclaimer(content.trim());
    source = "uploaded";
    generatedMode = null;
  } else {
    const org = await prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true },
    });
    const drafted = await draftIsoPolicyContent(
      entry,
      org?.name ?? "Organisation",
    );
    body = drafted.content;
    source = "generated";
    generatedMode = drafted.mode;
  }

  const doc = await prisma.isoPolicyDocument.upsert({
    where: { orgId_policyKey: { orgId, policyKey: key } },
    create: {
      orgId,
      policyKey: key,
      title: entry.title,
      source,
      content: body,
      generatedMode,
      status: "draft",
      createdById: user.id,
    },
    update: {
      title: entry.title,
      source,
      content: body,
      generatedMode,
      version: (existing?.version ?? 1) + (existing ? 1 : 0),
      // re-issuing a doc resets it to draft for re-review
      status: "draft",
    },
  });
  await writeAudit(user.id, "iso.policy.upsert", doc.id, {
    orgId,
    policyKey: key,
    source,
    generatedMode,
  });
  return NextResponse.json(
    { ok: true, id: doc.id, source, generatedMode },
    { status: existing ? 200 : 201 },
  );
import { hasPlanFeature } from "@/lib/billing";
}
