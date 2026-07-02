/**
 * SEBI CSCRF Policy Register (S44) — the org's view of the canonical policy
 * catalog joined with whatever documents it has produced, plus the generation
 * orchestrator (AI when available, grounded rule draft otherwise).
 */
import { prisma } from "@/lib/prisma";
import { aiEnabled, generateSebiPolicyDocument } from "@/lib/ai";
import {
  SEBI_POLICY_CATALOG,
  type SebiPolicyCatalogEntry,
} from "@/content/sebi-policy-catalog";
import { sebiRuleTemplate } from "@/content/sebi-policy-templates";
import { SEBI_CSCRF_STANDARDS } from "../../../prisma/seed-data/sebi-cscrf-catalog";
import { getSebiCompanyProfile, companyProfileText } from "./company-profile";

const STD_TITLE = new Map(SEBI_CSCRF_STANDARDS.map((s) => [s.code, s.title]));

const DISCLAIMER = "Disclaimer: This is a generated draft, not legal advice.";

/**
 * Guarantee the not-legal-advice disclaimer on every persisted draft. The rule
 * templates hardcode it; the LLM is instructed to include it but that is only a
 * prompt-level guard — enforce it here so a stray AI response can never persist
 * or ship (to a user or the auditor pack) an undisclaimed document.
 */
export function ensureDisclaimer(md: string): string {
  return /not legal advice/i.test(md) ? md : `${md.trimEnd()}\n\n${DISCLAIMER}`;
}

/**
 * Grounded structural fallback for ANY catalog entry — used when AI is off, and
 * for non-templated policies. Cites only the mandate standard codes/titles
 * (authored titles, real codes); never fabricates official clause text.
 */
export function policyRuleDraft(
  entry: SebiPolicyCatalogEntry,
  company: string,
): string {
  if (entry.sebiPolicyType)
    return sebiRuleTemplate(entry.sebiPolicyType, company);
  const mandate = entry.mandatedBy
    .map((c) => `- ${c} — ${STD_TITLE.get(c) ?? ""}`.trimEnd())
    .join("\n");
  const controls = entry.mandatedBy
    .map((c) => `- Implement and evidence: ${STD_TITLE.get(c) ?? c} (${c}).`)
    .join("\n");
  return `# ${entry.title} — ${company}

## 1. Purpose
${entry.purpose}

## 2. Scope
This policy applies to ${company}'s information assets, personnel and third parties within the SEBI CSCRF scope.

## 3. CSCRF mandate
This document addresses the following CSCRF standard(s):
${mandate}

## 4. Roles & responsibilities
The Designated Officer owns this policy; the IT Committee for REs reviews it; the Board / Partners / Proprietor approve it. Day-to-day responsibilities are assigned to the relevant system and process owners.

## 5. Control requirements
${controls}

## 6. Review
${entry.reviewCadence}

Disclaimer: This is a generated draft, not legal advice.`;
}

/**
 * Produce the markdown body for a policy: AI-grounded (company-aware) when AI is
 * enabled, otherwise the grounded rule draft. Returns content + provenance.
 */
export async function draftPolicyContent(
  entry: SebiPolicyCatalogEntry,
  orgId: string,
): Promise<{ content: string; mode: "ai" | "rule" }> {
  const profile = await getSebiCompanyProfile(orgId);
  if (aiEnabled) {
    const ai = await generateSebiPolicyDocument({
      title: entry.title,
      purpose: entry.purpose,
      mandate: entry.mandatedBy,
      company: profile.company,
      companyProfile: companyProfileText(profile),
    });
    if (ai) return { content: ensureDisclaimer(ai), mode: "ai" };
  }
  return { content: policyRuleDraft(entry, profile.company), mode: "rule" };
}

export type PolicyDocStatusValue =
  | "draft"
  | "in_review"
  | "approved"
  | "needs_update";

export type PolicyRegisterDoc = {
  id: string;
  source: "generated" | "uploaded";
  status: PolicyDocStatusValue;
  version: number;
  updatedAt: string;
  reviewDueAt: string | null;
  overdue: boolean;
  ownerName: string | null;
  generatedMode: string | null;
  fileName: string | null;
};

export type PolicyRegisterRow = {
  entry: SebiPolicyCatalogEntry;
  doc: PolicyRegisterDoc | null;
};

export type PolicyRegister = {
  items: PolicyRegisterRow[];
  summary: {
    total: number;
    inPlace: number;
    approved: number;
    coverage: number;
    reviewOverdue: number;
  };
};

/** Catalog ⨝ the org's produced documents, with a coverage summary. */
export async function getPolicyRegister(
  orgId: string,
  now: Date = new Date(),
): Promise<PolicyRegister> {
  const rows = await prisma.sebiPolicyDocument.findMany({ where: { orgId } });
  const byKey = new Map(rows.map((r) => [r.policyKey, r]));
  const items: PolicyRegisterRow[] = SEBI_POLICY_CATALOG.map((entry) => {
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
        fileName: r.fileName,
      },
    };
  });
  const inPlace = items.filter((i) => i.doc).length;
  return {
    items,
    summary: {
      total: items.length,
      inPlace,
      approved: items.filter((i) => i.doc?.status === "approved").length,
      coverage: items.length ? Math.round((inPlace / items.length) * 100) : 0,
      reviewOverdue: items.filter((i) => i.doc?.overdue).length,
    },
  };
}
