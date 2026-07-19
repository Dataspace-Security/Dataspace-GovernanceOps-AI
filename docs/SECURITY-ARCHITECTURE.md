# Security & Infrastructure Architecture

## Central Entry Point

**`src/lib/security.ts`** — barrel export of all security / infrastructure helpers.
Import from here in new code. Existing files keep working.

## Module Responsibilities (single source of truth)

| Module | Responsibility | Used By |
|--------|----------------|---------|
| `lib/env.ts` | Env reading (`getEnv`, `requireEnv`, `getEnvBool`), env detection (`currentEnv`, `isProduction`), `.env` loading | `validate-env.ts`, everywhere |
| `lib/validate-env.ts` | Startup-time validation (required, placeholder detection) | `instrumentation.ts`, root layout |
| `lib/cors.ts` | CORS headers, preflight, addCors | `middleware.ts` |
| `lib/csrf.ts` | CSRF token generation (`crypto.randomBytes`), validation | `middleware.ts` |
| `lib/rateLimit.ts` | `rateLimit()`, `apiRateLimit()`, `clientIp()` — single rate-limit impl | `middleware.ts`, `api-guard.ts`, AI routes |
| `lib/api-guard.ts` | `guardWrite()`, `limitBodySize()`, `safeHandler()` | API routes |
| `lib/ai-guard.ts` | `sanitizeAiInput()` — prompt-injection defense | AI routes |
| `lib/crypto.ts` | AES-256-GCM secret encryption | Anywhere at-rest secrets are stored |
| `lib/audit.ts` | `writeAudit()` — append-only audit log | All mutating routes |
| `lib/session.ts` | `getCurrentUser()`, `requireUser()`, `requireRole()` | Auth-dependent routes |
| `lib/compliance/tenant.ts` | `requireOrg()` — auth + tenant scoping | All member-only API routes |
| `lib/compliance/governanceGate.ts` | `requireGovernance()` — RBAC + plan check | Governance / DPDP routes |
| `lib/compliance/edit-access.ts` | `authorizeAssessmentEdit()` — fine-grained edit checks | Compliance edit routes |
| `middleware.ts` | Edge layer: CORS preflight, IP rate limit, CSRF validation, auditor page-block, i18n | Next.js request pipeline |

## Layered Defense Model

```
┌──────────────────────────────────────────────────────────────┐
│ Layer 0: middleware.ts                                      │
│   - CORS preflight (lib/cors.ts)                            │
│   - Per-IP API rate limit (lib/rateLimit.ts)                │
│   - CSRF validation (lib/csrf.ts)                           │
│   - Auditor page redirect                                   │
│   - i18n routing                                            │
└──────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌──────────────────────────────────────────────────────────────┐
│ Layer 1: API route — first lines of handler                 │
│   - requireOrg() (lib/compliance/tenant.ts)                 │
│   - requireGovernance() (lib/compliance/governanceGate.ts)   │
│   - guardWrite(req, routeKey, userId)                       │
│       → limitBodySize (lib/api-guard.ts)                    │
│       → rateLimitRoute     (lib/api-guard.ts → rateLimit)   │
│   - sanitizeAiInput(...) if AI route                        │
└──────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌──────────────────────────────────────────────────────────────┐
│ Layer 2: business logic                                     │
│   - Plan / entitlement checks                               │
│   - Domain queries (orgId-scoped via requireOrg context)    │
│   - writeAudit() for mutations                              │
│   - safeHandler() wrapper in catch blocks                   │
└──────────────────────────────────────────────────────────────┘
```

## Migration Path

**Existing imports keep working** — nothing has been removed.
For new code, prefer:

```ts
// Old (still valid):
import { rateLimit } from "@/lib/rateLimit";
import { sanitizeAiInput } from "@/lib/ai-guard";
import { requireOrg } from "@/lib/compliance/tenant";

// New (centralized):
import {
  rateLimit,
  sanitizeAiInput,
  requireOrg,
} from "@/lib/security";
```

## Bug History (consolidation fixes applied)

1. **CSRF token** was using `Buffer.from(token.sub + Date.now())` — predictable.
   → Replaced with `generateCsrfToken()` (`crypto.randomBytes`).
2. **CSRF validation logic** duplicated inline in middleware.
   → Replaced with `validateCsrf()` from `lib/csrf.ts`.
3. **Rate limiter** had two near-identical implementations (`rateLimit` in
   `lib/rateLimit.ts` and `apiRateLimit` inline in middleware).
   → Both consolidated in `lib/rateLimit.ts`. Middleware imports `apiRateLimit`.
4. **CORS** was defined in `lib/cors.ts` but never wired up.
   → Middleware now handles preflight + adds headers to all API responses.
5. **CORS disallowed-origin** sent `Access-Control-Allow-Origin: ""`.
   → Now returns no CORS headers + 403 on preflight.
6. **XFF left-most trust** let attackers rotate IPs to bypass rate limit.
   → `clientIp()` uses right-most (set by trusted proxy).
7. **Interview AI sanitization** had a logic bug: when `sanitizeAiInput`
   returned `null`, the original unsanitized content was passed to the LLM.
   → Fixed: reject the entire request if any user message fails sanitization.
8. **Env validation** was a static `NODE_ENV === "production"` check.
   → Now uses `currentEnv()` from shared `env.ts`, supports staging.
9. **Placeholder secrets** (e.g. `your-secret-here`) passed validation.
   → Added pattern detection (`changeme`, `example.com`, etc.).
