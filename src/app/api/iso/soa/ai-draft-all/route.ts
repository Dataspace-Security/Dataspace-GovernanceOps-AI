import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_27001_ANNEX_A } from "@/lib/iso/catalog";
import { draftSoaJustification } from "@/lib/iso/ai";
import { writeAudit } from "@/lib/audit";
import { hasPlanFeature } from "@/lib/billing";

export const dynamic = "force-dynamic";

/** Cap per invocation so a single request stays bounded; repeat to finish. */
const BATCH = 30;
const CONCURRENCY = 8;

/** Run an async mapper over items with a fixed concurrency. */
async function pool<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
  return out;
}

/**
 * Draft a justification for every applicable Annex A control that is still
 * missing one (bounded per call). AI when a key is configured; deterministic
 * fallback otherwise. Each draft is upserted; the user reviews/edits.
 */
export async function POST() {
  const { user, orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [profile, entries] = await Promise.all([
    prisma.isoProfile.findUnique({
      where: { orgId },
      select: { scope: true },
    }),
    prisma.isoSoaEntry.findMany({
      where: { orgId },
      select: { controlCode: true, applicable: true, justification: true },
    }),
  ]);
  const byCode = new Map(entries.map((e) => [e.controlCode, e]));
  const scope = profile?.scope ?? "";

  // Applicable controls (default applicable) with no justification yet.
  const missing = ISO_27001_ANNEX_A.filter((c) => {
    const e = byCode.get(c.code);
    const applicable = e ? e.applicable : true;
    return applicable && !(e?.justification ?? "").trim();
  }).slice(0, BATCH);

  let aiUsed = false;
  await pool(missing, CONCURRENCY, async (c) => {
    const { text, ai } = await draftSoaJustification({
      code: c.code,
      title: c.title,
      intent: c.intent,
      evidence: c.evidence,
      applicable: true,
      scope,
    });
    if (ai) aiUsed = true;
    await prisma.isoSoaEntry.upsert({
      where: { orgId_controlCode: { orgId, controlCode: c.code } },
      update: { justification: text },
      create: {
        orgId,
        controlCode: c.code,
        applicable: true,
        justification: text,
        status: "planned",
      },
    });
  });

  // How many applicable-missing remain after this batch.
  const remaining =
    ISO_27001_ANNEX_A.filter((c) => {
      const e = byCode.get(c.code);
      const applicable = e ? e.applicable : true;
      return applicable && !(e?.justification ?? "").trim();
    }).length - missing.length;

  await writeAudit(user.id, "iso.soa.ai_draft_all", undefined, {
    orgId,
    drafted: missing.length,
    ai: aiUsed,
  });
  return NextResponse.json({
    drafted: missing.length,
    remaining: Math.max(0, remaining),
    ai: aiUsed,
  });
}
