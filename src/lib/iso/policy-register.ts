/**
 * ISO/IEC 27001 ISMS Policy Library — the org's view of the canonical policy
 * catalog (clause 5.2 + Annex A 5.1) joined with whatever documents it has
 * produced, plus the generation orchestrator (AI when a key is configured,
 * grounded rule draft otherwise). The rule draft cites only the Annex A
 * control codes/titles the policy supports — it never fabricates normative text.
 */
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { llmJson } from "@/lib/ai/adapter";
import { ISO_27001_ANNEX_A } from "./catalog";
import {
  ISO_POLICY_CATALOG,
  type IsoPolicyCatalogEntry,
} from "@/content/iso-policy-catalog";

const ANNEX_TITLE = new Map(ISO_27001_ANNEX_A.map((c) => [c.code, c.title]));
const DISCLAIMER = "Disclaimer: This is a generated draft, not legal advice.";

/** Map an annexRef to a "code — title" citation; pass clause refs through. */
function refLabel(ref: string): string {
  const title = ANNEX_TITLE.get(ref);
  return title ? `${ref} — ${title}` : ref;
}

/** Guarantee the not-legal-advice disclaimer on every persisted draft. */
export function ensureDisclaimer(md: string): string {
  return /not legal advice/i.test(md) ? md : `${md.trimEnd()}\n\n${DISCLAIMER}`;
}

/** Grounded structural fallback used when AI is off. Real codes, authored prose. */
export function isoPolicyRuleDraft(
  entry: IsoPolicyCatalogEntry,
  company: string,
): string {
  const mandate = entry.annexRefs.map((r) => `- ${refLabel(r)}`).join("\n");
  const controls = entry.annexRefs
    .map((r) => `- Implement and evidence: ${refLabel(r)}.`)
    .join("\n");
  return `# ${entry.title} — ${company}

## 1. Purpose
${entry.purpose}

## 2. Scope
This policy applies to ${company}'s information, personnel, systems and third parties within the ISMS scope (ISO/IEC 27001:2022).

## 3. ISO/IEC 27001 mandate
This document supports the following requirement(s):
${mandate}

## 4. Roles & responsibilities
Top management approves this policy; the ISMS manager owns it and reviews it; system and process owners operate the controls day to day.

## 5. Policy requirements
${controls}

## 6. Review
${entry.reviewCadence}

${DISCLAIMER}`;
}

const PolicySchema = z.object({ content: z.string().min(1).max(12000) });

/**
 * Produce the markdown body for a policy: AI-grounded (company-aware) when a key
 * is configured, otherwise the grounded rule draft. Returns content + provenance.
 */
export async function draftIsoPolicyContent(
  entry: IsoPolicyCatalogEntry,
  company: string,
): Promise<{ content: string; mode: "ai" | "rule" }> {
  const out = await llmJson({
    system:
      'You author an ISO/IEC 27001:2022 topic-specific information security policy. Output JSON {"content": string} where content is a complete policy in markdown with these sections: Purpose, Scope, Policy statements, Roles & responsibilities, Compliance & exceptions, Review. Ground it in the supplied Annex A references and the organisation name. Be specific and actionable but do NOT quote ISO normative text, and end with the exact line "Disclaimer: This is a generated draft, not legal advice."',
    user: JSON.stringify({
      title: entry.title,
      purpose: entry.purpose,
      annexRefs: entry.annexRefs.map(refLabel),
      reviewCadence: entry.reviewCadence,
      company,
    }),
    schema: PolicySchema,
    maxTokens: 1800,
    temperature: 0.3,
  });
  if (out?.content)
    return { content: ensureDisclaimer(out.content), mode: "ai" };
  return { content: isoPolicyRuleDraft(entry, company), mode: "rule" };
}

export type PolicyStatusValue =
  | "draft"
  | "in_review"
  | "approved"
  | "needs_update";

export type IsoPolicyRegisterDoc = {
  id: string;
  source: "generated" | "uploaded";
  status: PolicyStatusValue;
  version: number;
  updatedAt: string;
  reviewDueAt: string | null;
  overdue: boolean;
  ownerName: string | null;
  generatedMode: string | null;
};

export type IsoPolicyRegisterRow = {
  entry: IsoPolicyCatalogEntry;
  doc: IsoPolicyRegisterDoc | null;
};

export type IsoPolicySummary = {
  total: number;
  inPlace: number;
  approved: number;
  coverage: number;
  reviewOverdue: number;
};

/** Pure coverage rollup over register rows — testable without the DB. */
export function policyRegisterSummary(
  rows: { doc: { status: string; overdue: boolean } | null }[],
): IsoPolicySummary {
  const inPlace = rows.filter((r) => r.doc).length;
  return {
    total: rows.length,
    inPlace,
    approved: rows.filter((r) => r.doc?.status === "approved").length,
    coverage: rows.length ? Math.round((inPlace / rows.length) * 100) : 0,
    reviewOverdue: rows.filter((r) => r.doc?.overdue).length,
  };
}

export type IsoPolicyRegister = {
  items: IsoPolicyRegisterRow[];
  summary: IsoPolicySummary;
};

/** Catalog ⨝ the org's produced documents, with a coverage summary. Org-scoped. */
export async function getIsoPolicyRegister(
  orgId: string,
  now: Date = new Date(),
): Promise<IsoPolicyRegister> {
  const rows = await prisma.isoPolicyDocument.findMany({ where: { orgId } });
  const byKey = new Map(rows.map((r) => [r.policyKey, r]));
  const items: IsoPolicyRegisterRow[] = ISO_POLICY_CATALOG.map((entry) => {
    const r = byKey.get(entry.key);
    if (!r) return { entry, doc: null };
    const overdue = !!r.reviewDueAt && r.reviewDueAt.getTime() < now.getTime();
    return {
      entry,
      doc: {
        id: r.id,
        source: r.source,
        status: r.status,
        version: r.version,
        updatedAt: r.updatedAt.toISOString().slice(0, 10),
        reviewDueAt: r.reviewDueAt
          ? r.reviewDueAt.toISOString().slice(0, 10)
          : null,
        overdue,
        ownerName: r.ownerName,
        generatedMode: r.generatedMode,
      },
    };
  });
  return { items, summary: policyRegisterSummary(items) };
}
