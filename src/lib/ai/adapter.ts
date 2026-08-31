import { z } from "zod";

/**
 * Provider-agnostic LLM adapter. Supports:
 * - Anthropic via ANTHROPIC_BASE_URL (gateway or direct)
 * - OpenAI via OPENAI_API_KEY (default)
 *
 * Every call is schema-validated and **never throws**: with no API key, a
 * timeout, an HTTP error, bad JSON or a schema mismatch it returns `null`,
 * and callers fall back to the rule-based path.
 */

/* ─── Anthropic ─────────────────────────────────────────────────────────── */

export function getAnthropicApiKey(): string | null {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  return key ? key : null;
}

export function getAnthropicBaseUrl(): string {
  return (
    process.env.ANTHROPIC_BASE_URL?.trim().replace(/\/api$/, "") ||
    "https://api.anthropic.com/v1"
  );
}

export const anthropicEnabled = Boolean(getAnthropicApiKey());

/* ─── OpenAI (legacy) ───────────────────────────────────────────────────── */

export function getOpenAiApiKey(): string | null {
  const key = process.env.OPENAI_API_KEY?.trim();
  return key ? key : null;
}

export const aiEnabled = anthropicEnabled || Boolean(getOpenAiApiKey());
export const AI_MODEL =
  process.env.AI_MODEL ??
  process.env.OPENAI_MODEL ??
  "claude-sonnet-4-20250514";

const DEFAULT_TIMEOUT_MS = 60_000;

/* ─── Helpers ───────────────────────────────────────────────────────────── */

export function parseJsonResponse<T>(
  content: string | null | undefined,
  schema: z.ZodType<T>,
): T | null {
  if (!content) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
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

/* ─── Anthropic call ─────────────────────────────────────────────────────── */

async function callAnthropic<T>(req: LlmRequest<T>): Promise<T | null> {
  const key = getAnthropicApiKey();
  if (!key) return null;

  const baseUrl = getAnthropicBaseUrl().replace(/\/+$/, "");
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    req.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  );

  try {
    const res = await fetch(`${baseUrl}/api/v1/chat/completions`, {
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
      console.warn(`[ai] Anthropic gateway failed: HTTP ${res.status}`);
      const body = await res.text().catch(() => "");
      console.warn(`[ai] Response: ${body.slice(0, 500)}`);
      return null;
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return parseJsonResponse(data.choices?.[0]?.message?.content, req.schema);
  } catch (err) {
    const reason = err instanceof Error ? err.name : "unknown";
    console.warn(`[ai] Anthropic gateway error: ${reason}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/* ─── OpenAI call ────────────────────────────────────────────────────────── */

async function callOpenAi<T>(req: LlmRequest<T>): Promise<T | null> {
  const key = getOpenAiApiKey();
  if (!key) return null;

  const ENDPOINT = "https://api.openai.com/v1/chat/completions";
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
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/* ─── Main entry ─────────────────────────────────────────────────────────── */

export async function llmJson<T>(req: LlmRequest<T>): Promise<T | null> {
  // Prefer Anthropic gateway if configured
  if (anthropicEnabled) {
    const result = await callAnthropic(req);
    if (result !== null) return result;
    // Fall through to OpenAI if Anthropic fails
  }

  return callOpenAi(req);
}
