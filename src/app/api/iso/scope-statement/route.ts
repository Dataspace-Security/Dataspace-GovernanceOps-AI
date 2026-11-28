import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { draftScopeStatement } from "@/lib/iso/ai";
import type { ScopeStatementInput } from "@/lib/iso/scope-statement";
import { writeAudit } from "@/lib/audit";

/** Gather the clause-4.3 grounding inputs for the org. */
async function scopeInputs(orgId: string): Promise<ScopeStatementInput> {
  const [org, profile, parties, legal, assets] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true },
    }),
    prisma.isoProfile.findUnique({ where: { orgId } }),
    prisma.isoInterestedParty.findMany({
      where: { orgId, status: "active" },
      select: { name: true },
    }),
    prisma.isoLegalRequirement.findMany({
      where: { orgId },
      select: { title: true },
    }),
    prisma.isoAsset.findMany({
      where: { orgId, status: "active" },
      select: { assetType: true, location: true },
    }),
  ]);
  const ctx = (profile?.context ?? {}) as {
    boundaries?: string;
    exclusions?: string;
  };
  return {
    orgName: org?.name ?? "",
    scope: profile?.scope ?? "",
    boundaries: ctx.boundaries ?? "",
    exclusions: ctx.exclusions ?? "",
    interestedParties: parties.map((p) => p.name),
    legalTitles: legal.map((l) => l.title),
    assetTypes: assets.map((a) => a.assetType),
    locations: assets.map((a) => a.location ?? "").filter(Boolean),
    riskMethod: profile?.riskMethod ?? "",
  };
}

const bodySchema = z.union([
  z.object({ action: z.literal("generate") }),
  z.object({
    content: z.string().trim().min(1).max(8000),
    source: z.enum(["generated", "edited"]).default("edited"),
  }),
]);

/**
 * ISMS scope statement (clause 4.3). Gated to iso_27001; org-scoped; audited.
 * POST {action:"generate"} returns an AI/rule draft (not persisted); POST
 * {content} upserts the saved statement (resets to draft on edit).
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

  if ("action" in parsed.data) {
    const { content, ai } = await draftScopeStatement(await scopeInputs(orgId));
    await writeAudit(user.id, "iso.scope_statement.generate", orgId, {
      orgId,
      ai,
    });
    return NextResponse.json({ content, ai });
  }

  const { content, source } = parsed.data;
  await prisma.isoScopeStatement.upsert({
    where: { orgId },
    update: {
      content,
      source,
      status: "draft",
      approvedByName: null,
      approvedAt: null,
    },
    create: { orgId, content, source, status: "draft" },
  });
  await writeAudit(user.id, "iso.scope_statement.save", orgId, { orgId });
  return NextResponse.json({ ok: true });
}

const patchSchema = z.object({ status: z.enum(["draft", "approved"]) });

/** Approve / un-approve the saved scope statement (server-stamped). */
export async function PATCH(req: Request) {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const existing = await prisma.isoScopeStatement.findUnique({
    where: { orgId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 422 });
  }
  const approved = parsed.data.status === "approved";
  await prisma.isoScopeStatement.update({
    where: { orgId },
    data: {
      status: parsed.data.status,
      approvedByName: approved ? (user.name ?? user.email ?? "Approver") : null,
      approvedAt: approved ? new Date() : null,
    },
  });
  await writeAudit(user.id, "iso.scope_statement.status", orgId, {
    orgId,
    status: parsed.data.status,
  });
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
