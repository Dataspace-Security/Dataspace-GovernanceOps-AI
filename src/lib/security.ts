/**
 * Central barrel exports for the security & infrastructure layer.
 *
 * Import from here for new code. Existing imports from individual files
 * continue to work — this barrel is additive, not a breaking change.
 *
 * ── Architecture ──────────────────────────────────────────────
 *
 *  Layer 1 (Middleware)   → CORS preflight, global per-IP rate limit,
 *                            CSRF validation, auditor page blocking
 *  Layer 2 (Route guards) → guardWrite() for POST/PUT/PATCH/DELETE,
 *                            limitBodySize(), safeHandler()
 *  Layer 3 (Route logic)  → Auth (requireOrg), plan checks, business
 *                            logic, AI sanitization
 *
 *  Each layer is independent — you can use any combination.
 *  Example: middleware covers rate-limiting + CORS for all routes;
 *           AI routes add per-user rate-limit on top.
 */

// ── Environment ──────────────────────────────────────────────
export {
  currentEnv,
  isProduction,
  isStaging,
  isDevelopment,
  isTest,
  getEnv,
  requireEnv,
  loadEnvFiles,
  getEnvJson,
  getEnvNumber,
  getEnvBool,
  envSummary,
  debugLogEnv,
} from "./env";

export { validateEnv } from "./validate-env";

// ── CORS ─────────────────────────────────────────────────────
export { corsHeaders, corsPreflight, addCors } from "./cors";

// ── CSRF ─────────────────────────────────────────────────────
export {
  generateCsrfToken,
  setCsrfCookie,
  getCsrfToken,
  validateCsrf,
  csrfHeaders,
} from "./csrf";

// ── Rate Limiting ────────────────────────────────────────────
export {
  rateLimit,
  apiRateLimit,
  API_LIMIT,
  API_WINDOW_MS,
  clientIp,
} from "./rateLimit";

// ── API Guards (apply in route handlers) ────────────────────
export {
  guardWrite,
  limitBodySize,
  safeHandler,
  MAX_JSON_BODY_BYTES,
  MAX_UPLOAD_BODY_BYTES,
} from "./api-guard";

// ── AI Guard ─────────────────────────────────────────────────
export { sanitizeAiInput } from "./ai-guard";

// ── Cryptography ─────────────────────────────────────────────
export { encryptSecret, decryptSecret, isEncrypted } from "./crypto";

// ── Audit Logging ────────────────────────────────────────────
export { writeAudit } from "./audit";

// ── Session ──────────────────────────────────────────────────
export { getCurrentUser, requireUser, requireRole, hasRole } from "./session";

// ── Tenant Isolation ─────────────────────────────────────────
export { requireOrg } from "./compliance/tenant";
export { requireGovernance } from "./compliance/governanceGate";
export { authorizeAssessmentEdit } from "./compliance/edit-access";
