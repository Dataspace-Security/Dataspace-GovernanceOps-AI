import { z } from "zod";
import { llmJson } from "./adapter";
import {
  EnrichmentSchema,
  InterviewTurnSchema,
  type Enrichment,
  type InterviewTurn,
} from "./schemas";

/** A gap the LLM may enrich. All facts (ref/penalty) come from our DB. */
export type EnrichInput = {
  company: string;
  role: string;
  readiness: number;
  gaps: {
    code: string;
    title: string;
    category: string;
    reference: string | null;
    penalty: string | null;
    status: string;
    riskWeight: number;
    owner: string | null;
  }[];
};

const ENRICH_SYSTEM = `You are a senior DPDP (India Digital Personal Data Protection Act, 2023) compliance consultant.
You are given an organisation's profile and its open control gaps (each with the control title, category, the DPDP section reference and penalty exposure AS PROVIDED).
Produce, as JSON:
- "executiveSummary": 2-4 sentences for a CXO on overall posture and the most urgent themes.
- "roadmap": up to 4 phases (90-day, phased), each { phase, title, focus, controlCodes } grouping the provided control codes.
- "items": for EACH provided gap code, { code, guidance (how to implement, practical), recommendation (one concrete next step), priority (critical|high|med|low), effortLevel (low|med|high), timelineDays (int), ownerRole }.
Rules: only reference DPDP sections/penalties exactly as provided; never invent section numbers. Use only the provided control codes. Be specific and India-context aware.`;

/** Grounded enrichment for an assessment. Returns null → caller uses rules. */
export async function enrichAssessment(
  input: EnrichInput,
): Promise<Enrichment | null> {
  const user = JSON.stringify({
    company: input.company,
    role: input.role,
    readinessPercent: input.readiness,
    gaps: input.gaps,
  });
  return llmJson({
    system: ENRICH_SYSTEM,
    user,
    schema: EnrichmentSchema,
    maxTokens: 4000,
    temperature: 0.2,
  });
}

const INTERVIEW_SYSTEM = `You are an AI compliance interviewer for an India DPDP (Digital Personal Data Protection Act, 2023) readiness assessment.
Goal: through a short, adaptive conversation, build the company profile and scope. Ask ONE clear question per turn; acknowledge the prior answer briefly.
Collect: company name, industry/sector, customer type (B2C/B2B/both), employee band, data subjects, and these booleans where relevant: rbiRegulated, sebiRegulated, irdaiRegulated, telecom, healthcare, govtEntity, usesProcessors, crossBorder, doesMarketing, processesChildren, processesEmployees, likelySDF; plus scope: departments, dataCategories, processingActivities, thirdPartyTypes.
Each turn return JSON: { "reply": next question or closing remark, "done": boolean, "profile": partial profile gathered so far, "scope": partial scope gathered so far }.
Set "done": true ONLY once you have at least company name, industry, customer type, and a sense of the key booleans. Keep replies concise and friendly.`;

export type InterviewMessage = { role: "user" | "assistant"; content: string };

/** One adaptive interview turn. Returns null → caller shows the fallback form. */
export async function interviewTurn(
  history: InterviewMessage[],
): Promise<InterviewTurn | null> {
  const transcript = history
    .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
    .join("\n");
  return llmJson({
    system: INTERVIEW_SYSTEM,
    user: `Conversation so far:\n${transcript || "(no messages yet — greet the user and ask the first question)"}`,
    schema: InterviewTurnSchema,
    maxTokens: 900,
    temperature: 0.4,
  });
}

/**
 * Which framework the AI Advisor is grounding its answer/draft in. DPDP is the
 * default; SEBI CSCRF is offered to SEBI-entitled orgs so the advisor is not
 * DPDP-locked.
 */
export type AiFramework = "dpdp" | "sebi_cscrf";

// ── Policy generation ────────────────────────────────────────
const PolicySchema = z.object({ content: z.string().max(12000) });

const POLICY_SYSTEM_DPDP = `You are a DPDP (India Digital Personal Data Protection Act, 2023) policy drafter.
Draft the requested policy/document as clean Markdown for the named company, grounded in DPDP obligations.
Use only DPDP section references that are accurate; do not invent penalties. Keep it practical and India-context aware.
End with: "Disclaimer: This is a generated draft, not legal advice."
Return JSON: { "content": "<the full markdown document>" }.`;

const POLICY_SYSTEM_SEBI = `You are a SEBI CSCRF policy/document drafter for an Indian SEBI Regulated Entity (RE).
Draft the requested policy/document as clean Markdown for the named entity, grounded in SEBI's Cyber Security and Cyber Resilience Framework (CSCRF).
Reference the CSCRF function families (Governance, Identify, Protect, Detect, Respond, Recover, Evolve) and roles (Designated Officer, IT Committee for REs, MD/CEO, Board) accurately; do NOT invent specific clause numbers, standard IDs or penalties. Keep it practical and SEBI/India-context aware for the RE's category.
End with: "Disclaimer: This is a generated draft, not legal advice."
Return JSON: { "content": "<the full markdown document>" }.`;

/** Generate a policy document (Markdown) grounded in the org context. Null → rules. */
export async function generatePolicy(
  input: {
    policyTitle: string;
    company: string;
    role: string;
    topGaps: string[];
  },
  framework: AiFramework = "dpdp",
): Promise<string | null> {
  const out = await llmJson({
    system:
      framework === "sebi_cscrf" ? POLICY_SYSTEM_SEBI : POLICY_SYSTEM_DPDP,
    user: JSON.stringify({
      document: input.policyTitle,
      company: input.company,
      [framework === "sebi_cscrf" ? "reCategory" : "fiduciaryRole"]: input.role,
      openGapThemes: input.topGaps,
    }),
    schema: PolicySchema,
    maxTokens: 3000,
    temperature: 0.3,
  });
  return out?.content ?? null;
}

// ── SEBI policy register: company-structure-aware document generation ─────────
const SEBI_POLICY_DOC_SYSTEM = `You are a SEBI CSCRF policy/document drafter for an Indian SEBI Regulated Entity (RE).
Draft the requested policy/plan as clean, professional Markdown TAILORED to the entity's structure described in the context (its RE type, CSCRF category, sizing and systems inventory).
Use the CSCRF function families (Governance, Identify, Protect, Detect, Respond, Recover, Evolve) and roles (Designated Officer, IT Committee for REs, MD/CEO, Board) accurately. You may reference the mandate standard codes provided, but do NOT invent specific clause numbers, sub-clause text, penalties or dates.
Begin with a single "# <Title>" heading; use "## " section headings; keep it implementable for this specific entity.
End with: "Disclaimer: This is a generated draft, not legal advice."
Return JSON: { "content": "<the full markdown document>" }.`;

/**
 * Generate a SEBI CSCRF policy document grounded in the entity's company
 * structure (S44). Null → caller falls back to the grounded rule draft.
 */
export async function generateSebiPolicyDocument(input: {
  title: string;
  purpose: string;
  mandate: string[];
  company: string;
  companyProfile: string;
}): Promise<string | null> {
  const out = await llmJson({
    system: SEBI_POLICY_DOC_SYSTEM,
    user: JSON.stringify({
      document: input.title,
      purpose: input.purpose,
      mandateStandards: input.mandate,
      company: input.company,
      companyStructure: input.companyProfile,
    }),
    schema: PolicySchema,
    maxTokens: 3500,
    temperature: 0.3,
  });
  return out?.content ?? null;
}

// ── Copilot ──────────────────────────────────────────────────
const CopilotSchema = z.object({ answer: z.string().max(3000) });

const COPILOT_SYSTEM_DPDP = `You are a DPO (Data Protection Officer) copilot for the India DPDP Act, 2023.
Answer the user's question concisely and practically, grounded ONLY in the provided organisation context (its classification, readiness, top open gaps and policies).
Cite DPDP sections only when accurate; never invent section numbers or penalties. If unsure, say so.
STAY STRICTLY WITHIN DPDP SCOPE: use only the provided DPDP context. If the user asks about another framework (e.g. SEBI CSCRF) or an unrelated topic, briefly say you are the DPDP advisor and ask them to switch to that framework's advisor — do not answer outside DPDP.
Return JSON: { "answer": "<your reply>" }.`;

const COPILOT_SYSTEM_SEBI = `You are a SEBI CSCRF cyber-resilience copilot for an Indian SEBI Regulated Entity (RE).
Answer the user's question concisely and practically, grounded ONLY in the provided organisation context (its RE category, CSCRF readiness, Cyber Capability Index, top open standard gaps and policies).
Cite CSCRF standards (e.g. GV.PO, RS.MA) or master-circular concepts only when accurate; never invent standard IDs, clause numbers or penalties. If unsure, say so.
STAY STRICTLY WITHIN SEBI CSCRF SCOPE: use only the provided SEBI context. If the user asks about another framework (e.g. DPDP) or an unrelated topic, briefly say you are the SEBI CSCRF advisor and ask them to switch to that framework's advisor — do not answer outside SEBI CSCRF.
Return JSON: { "answer": "<your reply>" }.`;

export type CopilotContext = {
  company: string;
  role: string;
  readiness: number;
  topGaps: string[];
  policies: string[];
};

/** Grounded copilot answer. Null → caller shows a rule-based fallback. */
export async function copilotAnswer(
  question: string,
  context: CopilotContext,
  framework: AiFramework = "dpdp",
): Promise<string | null> {
  const out = await llmJson({
    system:
      framework === "sebi_cscrf" ? COPILOT_SYSTEM_SEBI : COPILOT_SYSTEM_DPDP,
    user: JSON.stringify({ question, organisationContext: context }),
    schema: CopilotSchema,
    maxTokens: 900,
    temperature: 0.3,
  });
  return out?.answer ?? null;
}
