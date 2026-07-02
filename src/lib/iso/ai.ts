// AI-assisted ISO 27001 authoring (deepening). Wraps the shared LLM adapter
// (schema-validated) with a deterministic rule-based fallback, so both features
// work with AND without an OPENAI_API_KEY. Mirrors src/lib/ai/operational.ts.

import { z } from "zod";
import { llmJson } from "@/lib/ai/adapter";
import { ISO_27001_ANNEX_A } from "./catalog";
import {
  buildManagementReviewInputs,
  type ManagementReviewSnapshot,
  type MrInputSection,
} from "./management-review-pack";
import {
  certificationPlanFallback,
  type CertPlanInput,
  type CertPlan,
} from "./cert-plan";
import {
  assetRiskCandidates,
  type AssetForRisk,
  type RiskCandidate,
} from "./asset-risk";
import {
  scopeStatementFallback,
  type ScopeStatementInput,
} from "./scope-statement";
import {
  auditPlanFallback,
  type AuditPlanInput,
  type AuditProgrammeDraft,
} from "./audit-plan";
import {
  ismsManualFallback,
  type IsmsManualInput,
  type IsmsManual,
} from "./manual";
import {
  internalAuditReportFallback,
  type IaReportInput,
  type IaReport,
} from "./ia-report";
import {
  mrMinutesFallback,
  type MrMinutesInput,
  type MrMinutes,
} from "./mr-minutes";

const VALID_CODES = new Set(ISO_27001_ANNEX_A.map((c) => c.code));
const CONTROL_BY_CODE = new Map(ISO_27001_ANNEX_A.map((c) => [c.code, c]));

/**
 * Normalise an LLM-returned control reference to a catalog code, tolerating
 * verbose forms ("A.8.8 — Management of…", "Annex A.8.8", "8.8") — returns the
 * canonical "A.8.8" if it exists in the catalog, else null.
 */
export function normalizeControlCode(raw: string): string | null {
  const m = /A?\.?\s*(\d+)\.(\d+)/i.exec(raw.trim());
  if (!m) return null;
  const code = `A.${m[1]}.${m[2]}`;
  return VALID_CODES.has(code) ? code : null;
}

// ── SoA justification drafting ──────────────────────────────────────────────

export type SoaDraftInput = {
  code: string;
  title: string;
  intent: string;
  evidence: string;
  applicable: boolean;
  /** The org's documented ISMS scope (clause 4), for grounding. */
  scope: string;
};

const SoaJustificationSchema = z.object({
  justification: z.string().min(1).max(900),
});

function scopeExcerpt(scope: string): string {
  const s = scope.trim();
  if (!s) return "the defined ISMS scope";
  return s.length > 160 ? s.slice(0, 157) + "…" : s;
}

/** Deterministic justification when the LLM is unavailable. */
export function soaJustificationFallback(i: SoaDraftInput): string {
  if (!i.applicable) {
    return `${i.code} ${i.title} is excluded from the Statement of Applicability: based on a documented risk assessment it is not relevant to ${scopeExcerpt(
      i.scope,
    )}. The basis for exclusion is recorded and will be reconfirmed at each management review.`;
  }
  return `${i.code} ${i.title} is applicable to ${scopeExcerpt(
    i.scope,
  )}. ${i.intent} Implementation: a documented policy/procedure is approved and assigned to an owner, operated as business-as-usual, with evidence retained for audit (e.g. ${i.evidence}).`;
}

export async function draftSoaJustification(
  i: SoaDraftInput,
): Promise<{ text: string; ai: boolean }> {
  const out = await llmJson({
    system:
      'You write Statement of Applicability justifications for ISO/IEC 27001:2022 Annex A controls. Output JSON {"justification": string}. 2–4 sentences. If applicable, state why the control applies to the ISMS scope and summarise how it is implemented and evidenced. If excluded, give a defensible basis for exclusion. Use the organisation\'s own wording; do NOT quote ISO normative text.',
    user: JSON.stringify({
      control: { code: i.code, title: i.title, intent: i.intent },
      applicable: i.applicable,
      ismsScope: i.scope || null,
    }),
    schema: SoaJustificationSchema,
    maxTokens: 400,
    temperature: 0.2,
  });
  return out
    ? { text: out.justification, ai: true }
    : { text: soaJustificationFallback(i), ai: false };
}

// ── Risk treatment suggestion (Annex A controls for a risk) ─────────────────

export type RiskSuggestInput = {
  title: string;
  asset: string | null;
  likelihood: number;
  impact: number;
};

const RiskSuggestSchema = z.object({
  controlCodes: z.array(z.string()).max(10),
  rationale: z.string().max(700),
});

/** Keyword → Annex A control codes (kept to codes that exist in the catalog). */
const KEYWORD_CONTROLS: { match: RegExp; codes: string[] }[] = [
  {
    match: /(access|password|credential|privileg|identit|authenticat|account)/i,
    codes: ["A.5.15", "A.5.16", "A.5.17", "A.5.18", "A.8.2", "A.8.3", "A.8.5"],
  },
  { match: /(malware|ransom|virus|antivirus)/i, codes: ["A.8.7"] },
  { match: /(patch|vulnerab|exploit|cve)/i, codes: ["A.8.8"] },
  { match: /(backup|restore|recover)/i, codes: ["A.8.13"] },
  {
    match: /(encrypt|crypto|key management|tls|at rest|in transit)/i,
    codes: ["A.8.24"],
  },
  { match: /(log|monitor|siem|detect|alert)/i, codes: ["A.8.15", "A.8.16"] },
  {
    match: /(network|firewall|segment|perimeter)/i,
    codes: ["A.8.20", "A.8.21", "A.8.22"],
  },
  {
    match: /(vendor|supplier|third.?party|outsourc|cloud service)/i,
    codes: ["A.5.19", "A.5.20", "A.5.21", "A.5.22", "A.5.23"],
  },
  {
    match: /(physical|premises|facility|server room|datacent|data cent)/i,
    codes: ["A.7.1", "A.7.2", "A.7.3", "A.7.4"],
  },
  {
    match: /(incident|breach|compromise)/i,
    codes: ["A.5.24", "A.5.25", "A.5.26", "A.5.27"],
  },
  {
    match: /(classif|label|sensitiv|confidential data)/i,
    codes: ["A.5.12", "A.5.13"],
  },
  {
    match: /(train|awareness|phish|social eng|human error)/i,
    codes: ["A.6.3"],
  },
  {
    match: /(continuit|disaster|availab|outage|downtime|resilien)/i,
    codes: ["A.5.29", "A.5.30", "A.8.14"],
  },
  {
    match: /(develop|software|code|sdlc|secure coding|application)/i,
    codes: ["A.8.25", "A.8.26", "A.8.28"],
  },
  { match: /(data loss|exfiltrat|leak|dlp)/i, codes: ["A.8.12"] },
  { match: /(endpoint|device|laptop|mobile|byod)/i, codes: ["A.8.1", "A.6.7"] },
  { match: /(config|hardening|baseline)/i, codes: ["A.8.9"] },
];

/** Deterministic control suggestions from the risk text. */
export function riskTreatmentFallback(i: RiskSuggestInput): {
  controlCodes: string[];
  rationale: string;
} {
  const hay = `${i.title} ${i.asset ?? ""}`;
  const hits = new Set<string>();
  const reasons: string[] = [];
  for (const rule of KEYWORD_CONTROLS) {
    if (rule.match.test(hay)) {
      for (const c of rule.codes) if (VALID_CODES.has(c)) hits.add(c);
    }
  }
  // Always anchor on management direction + access control if nothing matched.
  if (hits.size === 0) {
    ["A.5.1", "A.5.15", "A.8.8"].forEach((c) => hits.add(c));
    reasons.push(
      "No specific keyword matched; anchored on policy (A.5.1), access control (A.5.15) and vulnerability management (A.8.8) as baseline mitigations.",
    );
  }
  const codes = [...hits].slice(0, 8).sort();
  const titles = codes
    .map((c) => CONTROL_BY_CODE.get(c)?.title)
    .filter(Boolean)
    .slice(0, 4)
    .join("; ");
  reasons.unshift(
    `Suggested Annex A controls for "${i.title}" (L${i.likelihood}×I${i.impact}): ${titles}.`,
  );
  return { controlCodes: codes, rationale: reasons.join(" ") };
}

export async function suggestRiskTreatment(
  i: RiskSuggestInput,
): Promise<{ controlCodes: string[]; rationale: string; ai: boolean }> {
  const out = await llmJson({
    system:
      'You map an information-security risk to the ISO/IEC 27001:2022 Annex A controls that best treat it. Output JSON {"controlCodes": string[], "rationale": string}. controlCodes MUST be Annex A codes of the form "A.5.1".."A.8.34". Choose 2–6 of the most relevant controls. rationale: 1–3 sentences. Do NOT quote ISO normative text.',
    user: JSON.stringify({
      risk: {
        title: i.title,
        asset: i.asset,
        likelihood: i.likelihood,
        impact: i.impact,
      },
    }),
    schema: RiskSuggestSchema,
    maxTokens: 400,
    temperature: 0.2,
  });
  if (out) {
    // Normalise + keep only codes that exist in the catalog (guards hallucination
    // and tolerates verbose "A.8.8 — title" forms the LLM may return).
    const codes = [
      ...new Set(
        out.controlCodes
          .map(normalizeControlCode)
          .filter((c): c is string => c !== null),
      ),
    ].slice(0, 8);
    if (codes.length > 0) {
      return { controlCodes: codes, rationale: out.rationale, ai: true };
    }
  }
  return { ...riskTreatmentFallback(i), ai: false };
}

// ── Management Review (clause 9.3) input pack ───────────────────────────────

const MrPackSchema = z.object({
  sections: z
    .array(
      z.object({
        key: z.string(),
        narrative: z.string().min(1).max(900),
      }),
    )
    .max(12),
});

/**
 * Draft the clause 9.3 management-review input pack. The deterministic builder
 * produces grounded narratives + the backing metrics from the ISMS snapshot; the
 * LLM (when configured) rewrites each narrative into executive prose constrained
 * to those same figures. Metrics are always the deterministic ones (the AI only
 * rewrites prose), so the pack can never report numbers the ISMS didn't supply.
 */
export async function draftManagementReviewPack(
  s: ManagementReviewSnapshot,
): Promise<{ sections: MrInputSection[]; ai: boolean }> {
  const base = buildManagementReviewInputs(s);
  const out = await llmJson({
    system:
      'You draft the ISO/IEC 27001:2022 clause 9.3 management-review input pack. You are given the nine required input topics, each with factual metrics and a draft narrative. Rewrite each narrative into concise, executive prose (2–4 sentences) grounded ONLY in the supplied metrics — never invent figures, dates or facts. Output JSON {"sections":[{"key":string,"narrative":string}]} covering every key provided. Do NOT quote ISO normative text.',
    user: JSON.stringify({
      topics: base.map((b) => ({
        key: b.key,
        label: b.label,
        metrics: b.metrics,
        draft: b.narrative,
      })),
    }),
    schema: MrPackSchema,
    maxTokens: 1400,
    temperature: 0.3,
  });
  if (out) {
    const byKey = new Map(out.sections.map((x) => [x.key, x.narrative]));
    return {
      sections: base.map((b) => ({
        ...b,
        narrative: byKey.get(b.key)?.trim() || b.narrative,
      })),
      ai: true,
    };
  }
  return { sections: base, ai: false };
}

// ── Path-to-certified plan ──────────────────────────────────────────────────

const CertPlanSchema = z.object({
  summary: z.string().min(1).max(900),
  phases: z
    .array(
      z.object({
        key: z.string(),
        objective: z.string().min(1).max(500),
      }),
    )
    .max(8),
});

/**
 * Draft the "Path to certified" plan. The deterministic builder produces the
 * phases, ordering, status, day windows and the concrete action list (drawn
 * from the live readiness gates). The LLM (when configured) only rewrites the
 * executive `summary` and each phase `objective` into crisper prose grounded in
 * those same actions + figures — it can never change the structure, the actions
 * or the numbers, so the plan can't claim a gate the ISMS didn't actually pass.
 */
export async function draftCertificationPlan(
  i: CertPlanInput,
): Promise<{ plan: CertPlan; ai: boolean }> {
  const base = certificationPlanFallback(i);
  const out = await llmJson({
    system:
      'You write an ISO/IEC 27001:2022 "path to certified" plan for a security lead. You are given an ordered set of phases, each with a status, a target window in days and the concrete outstanding actions, plus overall readiness figures. Rewrite ONLY the executive `summary` (2–4 sentences) and each phase `objective` (1–2 sentences) into clear, motivating prose grounded ONLY in the supplied actions and figures — never invent gates, numbers, dates, control codes or facts, and never claim a phase is complete unless its status says so. Output JSON {"summary":string,"phases":[{"key":string,"objective":string}]} covering every phase key. Do NOT quote ISO normative text.',
    user: JSON.stringify({
      readiness: {
        overall: i.readinessOverall,
        band: i.readinessBand,
        certified: i.certified,
        targetDays: i.forecast.certDays,
      },
      phases: base.phases.map((p) => ({
        key: p.key,
        title: p.title,
        status: p.status,
        targetDays: p.targetDays,
        objective: p.objective,
        actions: p.actions.map((a) => a.label),
      })),
    }),
    schema: CertPlanSchema,
    maxTokens: 900,
    temperature: 0.3,
  });
  if (out) {
    const byKey = new Map(out.phases.map((x) => [x.key, x.objective]));
    return {
      plan: {
        ...base,
        summary: out.summary.trim() || base.summary,
        phases: base.phases.map((p) => ({
          ...p,
          objective: byKey.get(p.key)?.trim() || p.objective,
        })),
      },
      ai: true,
    };
  }
  return { plan: base, ai: false };
}

// ── Asset-based risk identification (ISO 27005) ─────────────────────────────

const AssetRiskSchema = z.object({
  risks: z
    .array(
      z.object({
        i: z.number().int(),
        title: z.string().min(1).max(300),
        rationale: z.string().min(1).max(500),
      }),
    )
    .max(64),
});

/**
 * Draft candidate risks from the asset inventory (ISO 27005 asset→threat→risk).
 * The deterministic builder (asset-risk.ts) produces the candidate set, scores
 * (likelihood × impact from the asset's classification) and suggested Annex A
 * controls — always available with no key. The LLM, when configured, only
 * rewrites each candidate's `title` and `rationale` into sharper, asset-specific
 * prose; the scores and control codes stay deterministic so nothing is invented.
 * Nothing is persisted — the caller reviews and accepts candidates.
 */
export async function draftAssetRisks(
  assets: AssetForRisk[],
): Promise<{ candidates: RiskCandidate[]; ai: boolean }> {
  const base = assetRiskCandidates(assets);
  if (base.length === 0) return { candidates: base, ai: false };
  const out = await llmJson({
    system:
      'You sharpen ISO/IEC 27001 risk statements derived from an asset inventory. You are given candidate risks, each with an index `i`, the asset, a draft title and rationale, and a fixed score. Rewrite ONLY the `title` (a concise risk scenario, max ~120 chars) and `rationale` (1–2 sentences) for each, grounded in the supplied asset and threat — never change the score or invent controls, and keep the same `i`. Output JSON {"risks":[{"i":number,"title":string,"rationale":string}]} covering every index. Do NOT quote ISO normative text.',
    user: JSON.stringify({
      candidates: base.map((c, i) => ({
        i,
        asset: c.assetName,
        assetType: c.assetType,
        title: c.title,
        rationale: c.rationale,
      })),
    }),
    schema: AssetRiskSchema,
    maxTokens: 1500,
    temperature: 0.3,
  });
  if (out) {
    const byIndex = new Map(out.risks.map((r) => [r.i, r]));
    return {
      candidates: base.map((c, i) => {
        const r = byIndex.get(i);
        return {
          ...c,
          title: r?.title?.trim() || c.title,
          rationale: r?.rationale?.trim() || c.rationale,
        };
      }),
      ai: true,
    };
  }
  return { candidates: base, ai: false };
}

// ── ISMS scope statement drafting (clause 4.3) ──────────────────────────────

const ScopeStatementSchema = z.object({
  content: z.string().min(1).max(4000),
});

/**
 * Draft the clause-4.3 ISMS scope statement. The deterministic builder
 * (scope-statement.ts) assembles a grounded statement from the ISMS profile,
 * interested parties (4.2), legal requirements (5.31), assets and risk method —
 * always available with no key. The LLM, when configured, only rewrites that
 * draft into polished, audit-ready prose grounded ONLY in the supplied facts —
 * never inventing locations, parties, laws or exclusions. Nothing is persisted.
 */
export async function draftScopeStatement(
  i: ScopeStatementInput,
): Promise<{ content: string; ai: boolean }> {
  const base = scopeStatementFallback(i);
  const out = await llmJson({
    system:
      'You write the clause-4.3 scope statement for an ISO/IEC 27001:2022 ISMS. You are given a deterministic draft plus the structured facts behind it (scope, boundaries, locations, asset types, interested parties, legal requirements, exclusions, risk method). Rewrite ONLY into clear, professional, audit-ready prose grounded STRICTLY in those facts — never add locations, parties, laws, exclusions or commitments that are not supplied, and keep it concise (3–6 short paragraphs). Output JSON {"content":string}. Do NOT quote ISO normative text verbatim.',
    user: JSON.stringify({ draft: base, facts: i }),
    schema: ScopeStatementSchema,
    maxTokens: 1200,
    temperature: 0.3,
  });
  if (out && out.content.trim()) {
    return { content: out.content.trim(), ai: true };
  }
  return { content: base, ai: false };
}

// ── Internal-audit programme planner (clause 9.2.2) ─────────────────────────

const AuditPlanSchema = z.object({
  objective: z.string().min(1).max(1200),
  audits: z
    .array(
      z.object({
        area: z.string().min(1),
        focusRationale: z.string().min(1).max(600),
      }),
    )
    .max(16),
});

/**
 * Draft a risk-prioritized annual internal-audit programme (clause 9.2.2). The
 * deterministic builder (audit-plan.ts) decides the audits, their scope,
 * criteria, priority and scheduled months from the org's live conformance and
 * control-coverage signals — always available with no key. The LLM, when
 * configured, only rewrites the programme `objective` and each audit's
 * `focusRationale` into sharper prose grounded in those same signals; it can
 * never change which audits run, their scope, criteria, priority or month.
 */
export async function draftAuditPlan(
  i: AuditPlanInput,
): Promise<{ plan: AuditProgrammeDraft; ai: boolean }> {
  const base = auditPlanFallback(i);
  const out = await llmJson({
    system:
      'You plan an ISO/IEC 27001:2022 clause 9.2 internal-audit programme for a security lead. You are given a programme objective and an ordered set of planned audits, each with its scope, scheduled month, priority and a draft rationale citing current conformance/coverage figures. Rewrite ONLY the `objective` (2–4 sentences) and each audit\'s `focusRationale` (1–2 sentences) into clear prose grounded ONLY in the supplied figures — never invent audits, dates, percentages, control codes or facts, and never change which areas are audited. Output JSON {"objective":string,"audits":[{"area":string,"focusRationale":string}]} covering every area. Do NOT quote ISO normative text.',
    user: JSON.stringify({
      year: i.year,
      objective: base.objective,
      audits: base.audits.map((a) => ({
        area: a.area,
        title: a.title,
        scope: a.scope,
        priority: a.priority,
        targetMonth: a.targetMonth,
        focusRationale: a.focusRationale,
      })),
    }),
    schema: AuditPlanSchema,
    maxTokens: 900,
    temperature: 0.3,
  });
  if (out) {
    const byArea = new Map(out.audits.map((x) => [x.area, x.focusRationale]));
    return {
      plan: {
        ...base,
        objective: out.objective.trim() || base.objective,
        audits: base.audits.map((a) => ({
          ...a,
          focusRationale: byArea.get(a.area)?.trim() || a.focusRationale,
        })),
      },
      ai: true,
    };
  }
  return { plan: base, ai: false };
}

// ── ISMS Manual (clause 7.5 apex document) ──────────────────────────────────

const IsmsManualSchema = z.object({
  sections: z
    .array(
      z.object({ key: z.string().min(1), body: z.string().min(1).max(2500) }),
    )
    .max(20),
});

/**
 * Draft the apex ISMS Manual (clause 7.5). The deterministic builder
 * (manual.ts) assembles the clause-ordered sections from the workspace's own
 * data — always available with no key. The LLM, when configured, only rewrites
 * each section's `body` into polished, audit-ready prose grounded ONLY in the
 * supplied facts; it can never change which sections exist or invent figures,
 * control codes, dates or commitments.
 */
export async function draftIsmsManual(
  i: IsmsManualInput,
): Promise<{ doc: IsmsManual; ai: boolean }> {
  const base = ismsManualFallback(i);
  const out = await llmJson({
    system:
      'You write the apex ISMS Manual (ISO/IEC 27001:2022, clause 7.5) for a security lead. You are given the manual\'s clause-ordered sections, each with a heading and a draft body containing factual figures. Rewrite ONLY each section\'s `body` into clear, professional, audit-ready prose grounded STRICTLY in the supplied facts — never invent figures, percentages, control codes, dates, roles or commitments, and never drop or add sections. Output JSON {"sections":[{"key":string,"body":string}]} covering every section key. Do NOT quote ISO normative text verbatim.',
    user: JSON.stringify({
      org: i.orgName,
      sections: base.sections.map((s) => ({
        key: s.key,
        heading: s.heading,
        body: s.body,
      })),
    }),
    schema: IsmsManualSchema,
    maxTokens: 2400,
    temperature: 0.3,
  });
  if (out) {
    const byKey = new Map(out.sections.map((x) => [x.key, x.body]));
    return {
      doc: {
        ...base,
        sections: base.sections.map((s) => ({
          ...s,
          body: byKey.get(s.key)?.trim() || s.body,
        })),
      },
      ai: true,
    };
  }
  return { doc: base, ai: false };
}

// ── Internal audit report (clause 9.2) ──────────────────────────────────────

const IaReportSchema = z.object({
  sections: z
    .array(
      z.object({ key: z.string().min(1), body: z.string().min(1).max(2000) }),
    )
    .max(12),
});

/**
 * Draft the internal audit report (ISO/IEC 27001:2022 clause 9.2). The
 * deterministic builder (ia-report.ts) assembles the clause-ordered sections,
 * the finding summary and the conclusion from the audit's own data — always
 * available with no key. The LLM, when configured, only rewrites each section's
 * `body` into clear, audit-ready prose grounded STRICTLY in the supplied facts;
 * it can never change the finding counts, conclusion verdict, sections, codes or
 * dates.
 */
export async function draftInternalAuditReport(
  i: IaReportInput,
): Promise<{ report: IaReport; ai: boolean }> {
  const base = internalAuditReportFallback(i);
  const out = await llmJson({
    system:
      'You write internal audit reports for an ISMS (ISO/IEC 27001:2022, clause 9.2) for a security lead. You are given the report\'s clause-ordered sections, each with a heading and a draft body containing factual figures and the conclusion. Rewrite ONLY each section\'s `body` into clear, professional, audit-ready prose grounded STRICTLY in the supplied facts — never change finding counts, the conformity verdict, control codes, dates or names, and never add or drop sections. Output JSON {"sections":[{"key":string,"body":string}]} covering every section key. Do NOT quote ISO normative text verbatim.',
    user: JSON.stringify({
      org: i.orgName,
      summary: base.summary,
      sections: base.sections.map((s) => ({
        key: s.key,
        heading: s.heading,
        body: s.body,
      })),
    }),
    schema: IaReportSchema,
    maxTokens: 1800,
    temperature: 0.3,
  });
  if (out) {
    const byKey = new Map(out.sections.map((x) => [x.key, x.body]));
    return {
      report: {
        ...base,
        sections: base.sections.map((s) => ({
          ...s,
          body: byKey.get(s.key)?.trim() || s.body,
        })),
      },
      ai: true,
    };
  }
  return { report: base, ai: false };
}

// ── Management review minutes (clause 9.3) ──────────────────────────────────

const MrMinutesSchema = z.object({
  sections: z
    .array(
      z.object({ key: z.string().min(1), body: z.string().min(1).max(2000) }),
    )
    .max(10),
});

/**
 * Draft management review minutes (ISO/IEC 27001:2022 clause 9.3). The
 * deterministic builder (mr-minutes.ts) assembles the meeting header, the 9.3.2
 * inputs-considered checklist, the 9.3.3 decisions & actions and the conclusion
 * from the review's own data — always available with no key. The LLM, when
 * configured, only rewrites each section's `body` into clear, minute-style prose
 * grounded STRICTLY in the supplied facts; it can never change the input
 * coverage, decisions, actions, counts, the conclusion verdict or dates.
 */
export async function draftMrMinutes(
  i: MrMinutesInput,
): Promise<{ minutes: MrMinutes; ai: boolean }> {
  const base = mrMinutesFallback(i);
  const out = await llmJson({
    system:
      'You write management review minutes for an ISMS (ISO/IEC 27001:2022, clause 9.3) for a security lead. You are given the minutes\' clause-ordered sections, each with a heading and a draft body containing factual figures and the conclusion. Rewrite ONLY each section\'s `body` into clear, professional minute-style prose grounded STRICTLY in the supplied facts — never change input coverage, decisions, actions, counts, the suitability/adequacy/effectiveness verdict or dates, and never add or drop sections. Output JSON {"sections":[{"key":string,"body":string}]} covering every section key. Do NOT quote ISO normative text verbatim.',
    user: JSON.stringify({
      org: i.orgName,
      summary: base.summary,
      sections: base.sections.map((s) => ({
        key: s.key,
        heading: s.heading,
        body: s.body,
      })),
    }),
    schema: MrMinutesSchema,
    maxTokens: 1600,
    temperature: 0.3,
  });
  if (out) {
    const byKey = new Map(out.sections.map((x) => [x.key, x.body]));
    return {
      minutes: {
        ...base,
        sections: base.sections.map((s) => ({
          ...s,
          body: byKey.get(s.key)?.trim() || s.body,
        })),
      },
      ai: true,
    };
  }
  return { minutes: base, ai: false };
}
