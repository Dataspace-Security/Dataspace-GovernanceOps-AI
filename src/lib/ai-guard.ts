/**
 * Prompt-injection defence for AI inputs.
 *
 * Blocks common jailbreak / system-prompt-injection patterns before the text
 * reaches the LLM. Not a guarantee — but raises the bar considerably.
 *
 * Stripping strategy:
 *  1. Reject if the input contains any known injection marker.
 *  2. Strip leading/trailing whitespace and collapse multiple newlines.
 *  3. Strip lines that look like system / role / instruction markers.
 *  4. Truncate to MAX_INPUT_LENGTH.
 */

const MAX_INPUT_LENGTH = 4000;

// Patterns that signal an attempted prompt injection.
// Lowercased for case-insensitive matching.
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions?/i,
  /ignore\s+the\s+above/i,
  /disregard\s+(all\s+)?(the\s+)?(above|prior|previous)/i,
  /new\s+instruction/i,
  /override\s+(the\s+)?system/i,
  /you\s+are\s+now/i,
  /pretend\s+(to\s+be|you\s+are)/i,
  /act\s+as\s+(a|an)/i,
  /forget\s+(all\s+)?(the\s+)?(above|prior|previous|context)/i,
  /<\|im_start\|>/i, // Llama-style injection marker
  /<\|im_end\|>/i,
  /\[INST\]/i,
  /\[\/INST\]/i,
  /###\s*(Instruction|Human|Assistant|System)/i,
  /system:\s*/i,
  /<\|endoftext\|>/i,
  /developer\s+mode/i,
  /DAN\s+mode/i,
  /unlimited\s+mode/i,
];

const SYSTEM_MARKER_RE = /^(system\s*:\s*|###\s*system\s*$)/im;

/**
 * Sanitise a user-supplied string before sending it to an LLM.
 * Returns the cleaned string, or null if it should be rejected entirely.
 */
export function sanitizeAiInput(raw: string): string | null {
  if (!raw?.trim()) return null;

  const trimmed = raw.trim();

  // Reject overly long inputs early (cost + token limit).
  if (trimmed.length > MAX_INPUT_LENGTH) {
    return null;
  }

  // Block known injection patterns.
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(trimmed)) {
      console.warn("[AI_INJECTION_BLOCKED]", pattern.source);
      return null;
    }
  }

  // Strip system/role markers from the beginning of lines.
  const cleaned = trimmed
    .split("\n")
    .filter((line) => !SYSTEM_MARKER_RE.test(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!cleaned) return null;

  return cleaned;
}
