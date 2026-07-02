import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { llmJson } from "@/lib/ai";

// Regulatory Watch ingestion: turn a raw regulator update (pasted text or a
// fetched source) into a draft RegulatoryUpdate — an AI-drafted summary +
// suggested impacted controls, with a deterministic keyword fallback when AI is
// disabled (additive-AI rule: the manual/rule path always works).

export type DraftResult = {
  summary: string;
  impactedControlCodes: string[];
  aiGenerated: boolean;
};

/**
 * Pure keyword/code matcher used as the rule fallback (and unit-tested): a
 * control is "impacted" if its code is mentioned, or a significant word from its
 * title appears in the update text.
 */
export function matchControlsByKeywords(
  text: string,
  controls: { code: string; title: string }[],
): string[] {
  const t = text.toLowerCase();
  const hits = new Set<string>();
  for (const c of controls) {
    if (t.includes(c.code.toLowerCase())) {
      hits.add(c.code);
      continue;
    }
    const words = c.title
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 4);
    if (words.some((w) => t.includes(w))) hits.add(c.code);
  }
  return [...hits];
}

const DRAFT_SCHEMA = z.object({
  summary: z.string(),
  impactedControlCodes: z.array(z.string()),
});

/**
 * Draft a regulatory update from raw text. Uses the AI layer to summarise + tag
 * impacted controls (validated against the real catalogue); falls back to the
 * pure keyword matcher when AI is off or the call fails.
 */
export async function draftFromText(input: {
  title: string;
  source: string;
  text: string;
}): Promise<DraftResult> {
  const controls = await prisma.universalControl.findMany({
    select: { code: true, title: true },
  });
  const valid = new Set(controls.map((c) => c.code));

  const ai = await llmJson({
    system:
      "You triage regulatory updates for an Indian GRC platform. Given a regulator update and a control catalogue, write a 1-2 sentence plain-language summary and list ONLY the catalogue control codes the update materially impacts. Never invent codes.",
    user:
      `Title: ${input.title}\nSource: ${input.source}\n\nUpdate text:\n${input.text}\n\n` +
      `Control catalogue (code — title):\n${controls
        .map((c) => `${c.code} — ${c.title}`)
        .join("\n")}`,
    schema: DRAFT_SCHEMA,
    maxTokens: 600,
  });

  if (ai) {
    return {
      summary: ai.summary.trim() || input.text.slice(0, 240),
      impactedControlCodes: ai.impactedControlCodes.filter((c) => valid.has(c)),
      aiGenerated: true,
    };
  }

  return {
    summary: input.text.slice(0, 240),
    impactedControlCodes: matchControlsByKeywords(
      `${input.title} ${input.text}`,
      controls,
    ),
    aiGenerated: false,
  };
}
