import { z } from "zod";
import { llmJson } from "./adapter";

/**
 * Sprint 31 — AI operational assist. Each helper drafts grounded content via the
 * LLM, and is **null-safe**: with no OPENAI_API_KEY (or an invalid response),
 * `llmJson` returns null and we fall back to the deterministic template/rule
 * that shipped in S25/S26. Nothing here auto-sends — callers edit the draft.
 */

export type BreachAudience = "board" | "principals";

export type IncidentInput = {
  title: string;
  type: string;
  severity: string;
  dataCategories: string[];
  affectedCount?: number | null;
  description?: string | null;
};

const TextSchema = z.object({ text: z.string().min(1).max(8000) });

const SeveritySchema = z.object({
  severity: z.preprocess(
    (v) => (typeof v === "string" ? v.toLowerCase().trim() : v),
    z.enum(["low", "medium", "high", "critical"]),
  ),
  rationale: z.string().max(500),
});

// ── Pure fallbacks (deterministic, exported for tests) ───────────────
export function breachNoticeFallback(
  incident: IncidentInput,
  audience: BreachAudience,
): string {
  if (audience === "board") {
    return `To: Data Protection Board of India
Subject: Personal data breach notification — ${incident.title}

Nature of breach: ${incident.type.replace(/_/g, " ")} (${incident.severity} severity).
Categories of personal data affected: ${
      incident.dataCategories.length
        ? incident.dataCategories.join(", ")
        : "to be confirmed"
    }.
Approximate number of data principals affected: ${incident.affectedCount ?? "to be confirmed"}.
Likely consequences and the measures taken/proposed to mitigate harm are set out below.
${incident.description ? `\nSummary: ${incident.description}\n` : ""}
Point of contact: [Data Protection Officer].`;
  }
  return `Dear Data Principal,

We are writing to inform you of a personal data breach ("${incident.title}") that may affect your personal data${
    incident.dataCategories.length
      ? ` (${incident.dataCategories.join(", ")})`
      : ""
  }. We describe below the likely consequences and the measures we have taken, and the steps you may take to protect yourself.

If you have questions, please contact our Data Protection Officer at [email].`;
}

const DSR_FALLBACK: Record<string, string> = {
  access:
    "Thank you for your request. Please find the information we hold about you below/attached. If you need this in another format, let us know.",
  correction:
    "Thank you for your request. We have updated the personal data as requested. Please review and confirm the change.",
  erasure:
    "Thank you for your request. We have erased your personal data, except where retention is required by law. Details are set out below.",
  nomination:
    "Thank you. We have recorded your nomination as requested under the DPDP Act.",
  consent_withdrawal:
    "Thank you. We have recorded your consent withdrawal and ceased the relevant processing. Some processing required by law may continue.",
  grievance:
    "Thank you for raising this. We have reviewed your grievance and set out our response and any remedial steps below.",
};

export function dsrResponseFallback(type: string): string {
  return (
    DSR_FALLBACK[type] ??
    "Thank you for your request. We have actioned it and set out the details below."
  );
}

const HIGH_WORDS = [
  "unauthorized",
  "unauthorised",
  "exposed",
  "leak",
  "stolen",
];
const CRITICAL_WORDS = [
  "ransomware",
  "breach of sensitive",
  "mass",
  "critical",
];

export type SeveritySuggestion = {
  severity: "low" | "medium" | "high" | "critical";
  rationale: string;
};

export function severityFallback(description: string): SeveritySuggestion {
  const d = (description ?? "").toLowerCase();
  if (CRITICAL_WORDS.some((w) => d.includes(w))) {
    return { severity: "critical", rationale: "Critical keywords detected." };
  }
  if (HIGH_WORDS.some((w) => d.includes(w))) {
    return {
      severity: "high",
      rationale: "Indicators of unauthorised access/exposure detected.",
    };
  }
  return { severity: "medium", rationale: "Default pending triage." };
}

// ── AI wrappers (fall back when no key / invalid) ────────────────────
export async function draftBreachNotice(
  incident: IncidentInput,
  audience: BreachAudience,
): Promise<{ text: string; ai: boolean }> {
  const out = await llmJson({
    system:
      'You are a DPDP compliance officer. Draft a concise, factual breach notification. Output JSON {"text": string}. No fabricated facts; use placeholders where data is unknown.',
    user: JSON.stringify({ audience, incident }),
    schema: TextSchema,
    maxTokens: 800,
    temperature: 0.3,
  });
  return out
    ? { text: out.text, ai: true }
    : { text: breachNoticeFallback(incident, audience), ai: false };
}

export async function draftDsrResponse(
  type: string,
  details: string | null | undefined,
): Promise<{ text: string; ai: boolean }> {
  const out = await llmJson({
    system:
      'You are a DPDP DPO. Draft a courteous response to a data-principal request. Output JSON {"text": string}. Do not promise anything unlawful; use placeholders for specifics.',
    user: JSON.stringify({ type, details: details ?? "" }),
    schema: TextSchema,
    maxTokens: 600,
    temperature: 0.3,
  });
  return out
    ? { text: out.text, ai: true }
    : { text: dsrResponseFallback(type), ai: false };
}

export async function suggestIncidentSeverity(
  description: string,
): Promise<SeveritySuggestion & { ai: boolean }> {
  const out = await llmJson({
    system:
      'Classify the personal-data incident severity. Output JSON {"severity": "low|medium|high|critical", "rationale": string}.',
    user: JSON.stringify({ description }),
    schema: SeveritySchema,
    maxTokens: 200,
    temperature: 0,
  });
  return out
    ? { ...out, ai: true }
    : { ...severityFallback(description), ai: false };
}

// ── DPIA risk suggestions (Sprint 36) ────────────────────────────────
export type SuggestedRisk = {
  description: string;
  likelihood: number; // 1–5
  severity: number; // 1–5
  mitigation: string;
};

const clamp15 = (n: unknown) =>
  Math.min(5, Math.max(1, Math.round(Number(n) || 3)));

const DpiaRisksSchema = z.object({
  risks: z
    .array(
      z.object({
        description: z.string().min(1).max(400),
        likelihood: z.preprocess(clamp15, z.number().int().min(1).max(5)),
        severity: z.preprocess(clamp15, z.number().int().min(1).max(5)),
        mitigation: z.string().max(400).default(""),
      }),
    )
    .min(1)
    .max(8),
});

/** Deterministic DPIA risk starters when the LLM is unavailable. */
export function dpiaRisksFallback(processingDesc: string): SuggestedRisk[] {
  const has = (k: string) => processingDesc.toLowerCase().includes(k);
  const risks: SuggestedRisk[] = [
    {
      description:
        "Excessive collection — personal data gathered beyond what the stated purpose requires.",
      likelihood: 3,
      severity: 3,
      mitigation:
        "Apply data minimisation; map each field to a documented purpose and drop the rest.",
    },
    {
      description:
        "Weak consent / notice — data principals not clearly informed or consent not freely given.",
      likelihood: 3,
      severity: 4,
      mitigation:
        "Publish a DPDP-compliant notice and capture versioned, purpose-specific consent.",
    },
    {
      description:
        "Unauthorised access or breach exposing personal data at rest or in transit.",
      likelihood: 2,
      severity: 4,
      mitigation:
        "Encrypt at rest and in transit, enforce least-privilege access and log access.",
    },
  ];
  if (has("third") || has("vendor") || has("processor") || has("share")) {
    risks.push({
      description:
        "Processor / sub-processor risk — personal data shared without adequate contractual safeguards.",
      likelihood: 3,
      severity: 3,
      mitigation:
        "Execute DPAs with flow-down obligations and maintain a sub-processor register.",
    });
  }
  if (has("cross") || has("border") || has("transfer") || has("global")) {
    risks.push({
      description:
        "Cross-border transfer to a jurisdiction without equivalent protection.",
      likelihood: 2,
      severity: 3,
      mitigation:
        "Restrict transfers to permitted jurisdictions and record transfer safeguards.",
    });
  }
  return risks;
}

/** Suggest DPIA risks + safeguards from a processing description (AI + fallback). */
export async function suggestDpiaRisks(
  processingDesc: string,
): Promise<{ risks: SuggestedRisk[]; ai: boolean }> {
  const out = await llmJson({
    system:
      'Identify data-protection risks for the described processing under India\'s DPDP Act. Output JSON {"risks": [{"description": string, "likelihood": 1-5, "severity": 1-5, "mitigation": string}]}. Likelihood and severity are integers 1 (low) to 5 (high).',
    user: JSON.stringify({ processingDesc }),
    schema: DpiaRisksSchema,
    maxTokens: 800,
    temperature: 0.2,
  });
  return out
    ? { risks: out.risks, ai: true }
    : { risks: dpiaRisksFallback(processingDesc), ai: false };
}
