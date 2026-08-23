import { z } from "zod";

/**
 * Provider-agnostic LLM adapter. Hard-separated from `lib/assessment/*` (the rule
 * engine never imports this). Every call is schema-validated and **never throws**:
 * with no API key, a timeout, an HTTP error, bad JSON or a schema mismatch it
 * returns `null`, and callers fall back to the rule-based path. OpenAI today via
 * the REST API (no SDK dependency); swap the transport to change providers.
 */

/** Trimmed OpenAI key, or null when unset / blank (e.g. `OPENAI_API_KEY=""`). */
export function getOpenAiApiKey(): string | null {
  const key = process.env.OPENAI_API_KEY?.trim();
  return key ? key : null;
}

/** True when a non-empty OPENAI_API_KEY is present at module load. */
export const aiEnabled = Boolean(process.env.OPENAI_API_KEY?.trim());
export const AI_MODEL = process.env.OPENAI_MODEL ?? "gpt-4o-mini";

const ENDPOINT = "https://api.openai.com/v1/chat/completions";
const DEFAULT_TIMEOUT_MS = 60_000;

/** Parse + validate a model's JSON content. Pure + total (returns null on any failure). */
export function parseJsonResponse<T>(
  content: string | null | undefined,
  schema: z.ZodType<T>,
): T | null {
  if (!content) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    // Tolerate a fenced ```json block.
    const m = content.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      raw = JSON.parse(m[0]);
    } catch {
      return null;
    }
  }
  const parsed = schema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export type LlmRequest<T> = {
  system: string;
  user: string;
  schema: z.ZodType<T>;
  maxTokens?: number;
  timeoutMs?: number;
  temperature?: number;
};

/**
 * Single structured JSON completion. Returns the validated object, or null if AI
 * is disabled / the call fails / the output doesn't match the schema.
 */
export async function llmJson<T>(req: LlmRequest<T>): Promise<T | null> {
  const key = getOpenAiApiKey();
  if (!key) return null;

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    req.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  );
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: AI_MODEL,
        temperature: req.temperature ?? 0.2,
        max_tokens: req.maxTokens ?? 1200,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `${req.system}\n\nRespond ONLY with a single valid JSON object. Do not invent legal section numbers or penalties — use only those provided in the input.`,
          },
          { role: "user", content: req.user },
        ],
      }),
    });
    if (!res.ok) {
      console.warn(`[ai] OpenAI chat completion failed: HTTP ${res.status}`);
      return null;
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return parseJsonResponse(data.choices?.[0]?.message?.content, req.schema);
  } catch (err) {
    const reason = err instanceof Error ? err.name : "unknown";
    console.warn(`[ai] OpenAI chat completion error: ${reason}`);
    return null; // timeout / network / abort — fall back to rules
  } finally {
    clearTimeout(timer);
  }
}
