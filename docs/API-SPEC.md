# API Specification — Dataspace GovernanceOps AI

> Next.js Route Handlers under `/api`. All responses JSON unless a file stream.
> **Auth:** session via NextAuth (`getCurrentUser`). **Tenancy:** every handler
> scopes by `orgId` + ownership check. **Audit:** writes mutate → `writeAudit`.
> **Validation:** Zod on every body. Standard errors: `401` unauth, `403` no
> access/role, `404` not found, `422` invalid, `429` rate-limited, `503` feature
> disabled. Plan gating via `hasPlanFeature(orgId, feature)`.

Legend — Roles: `SA`=Super Admin · `CON`=Consultant · `OA`=Org Admin · `M`=Member.

---

## Auth & account (existing — reused)
| Method | Path | Notes |
|---|---|---|
| * | `/api/auth/*` | NextAuth (credentials + Google + Microsoft) |
| GET | `/api/account/export` | + now includes CompanyProfile/Assessment data |
| POST | `/api/account/delete` | cascade incl. compliance data |

---

## Billing & plans
| Method | Path | Role | Body / Notes |
|---|---|---|---|
| GET | `/api/billing/plan` | OA | current plan + features + seats |
| POST | `/api/billing/subscribe` | OA | `{ planKey, billingCycle }` → native Cashfree recurring subscription; returns `{ subscriptionId, subscriptionSessionId }` |
| POST | `/api/billing/confirm-subscription` | OA | `{ subscriptionId }` → server-side mandate status confirmation and plan activation |
| POST | `/api/billing/change` | OA | `{ planKey }` upgrade/downgrade |
| POST | `/api/payments/webhook/cashfree` | — | Cashfree signature-verified; updates `Subscription.status` / invoices |
| GET | `/api/billing/invoices` | OA | list invoices |

---

## Framework & Universal Control Library (admin)
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/api/frameworks` | any | list active frameworks (+ which org plan unlocks) |
| GET/POST | `/api/admin/frameworks` | SA | list / create framework |
| GET/PUT/DELETE | `/api/admin/frameworks/[id]` | SA | manage framework |
| GET/POST | `/api/admin/controls` | SA | list / create universal control |
| GET/PUT/DELETE | `/api/admin/controls/[id]` | SA | control + questions + `applicabilityRules` JSON |
| POST | `/api/admin/controls/[id]/mappings` | SA | add `FrameworkMapping` (crosswalk) |
| POST | `/api/admin/controls/[id]/dependencies` | SA | add prerequisite |

---

## Company profile & assessment (Assessment Engine — no AI)
| Method | Path | Role | Body → Response |
|---|---|---|---|
| POST | `/api/compliance/profile` | OA/CON | profile fields → `{ profileId }` (upsert, tenant-scoped) |
| POST | `/api/compliance/assessment` | OA/CON | `{ profileId, frameworkIds[], scope{departments[],dataCategories[],activities[],thirdPartyTypes[]} }` → runs classify + rule engine + creates items → `{ assessmentId }` |
| GET | `/api/compliance/assessment/[id]` | owner | full assessment (items grouped, scores, classification) |
| POST | `/api/compliance/assessment/[id]/classify` | owner | re-run classification → `{ role, rationale }` |
| PATCH | `/api/compliance/item` | owner | `{ itemId, status?, notes?, owner?, targetDate? }` → recompute scores → `{ frameworkScores[], overall }` |
| GET | `/api/compliance/assessment/[id]/estimator` | owner | `{ readinessScore, effort, estimatedDays, budgetBand }` (deterministic) |

**Rule-engine contract** (`lib/assessment/rules.ts`): `selectControls(profile,
scope, frameworkIds) → UniversalControl[]`; pure, no external calls.

---

## Evidence (Phase 1)
| Method | Path | Role | Notes |
|---|---|---|---|
| POST | `/api/compliance/item/[id]/evidence` | owner | multipart upload OR `{ kind:"link", url }` → `{ evidenceId, status:"uploaded" }` |
| PATCH | `/api/compliance/evidence/[id]` | OA/CON | `{ status }` (verify/reject) |
| DELETE | `/api/compliance/evidence/[id]` | owner | remove |

---

## AI Copilot (AI Engine — additive, gated `feature:ai`)
| Method | Path | Role | Notes |
|---|---|---|---|
| POST | `/api/ai/interview` | OA/CON | `{ assessmentId, message }` → `{ reply, stateUpdates, done }` (adaptive); on `done` triggers engine |
| POST | `/api/compliance/assessment/[id]/generate` | owner | rate-limited 4/min → enrich items (guidance, recommendation, priority, effort, timeline, owner) + summary + roadmap → `{ mode:"hybrid"|"rule", itemsEnriched }` |
| POST | `/api/ai/policy` | OA | `{ orgId, type }` → `{ policyId, content }` (gated Enterprise) |

> Guardrails: structured input only; sections/penalties from DB; schema-validated;
> 60s timeout; on failure returns `mode:"rule"` (never errors).

---

## Management Action Plan & Remediation
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/api/compliance/assessment/[id]/action-plan` | owner | derived prioritised plan (rule-based; AI-refined if generated) |
| POST | `/api/compliance/assessment/[id]/action-plan/accept` | OA/CON | `{ itemIds[] }` → create `RemediationTask`s |
| GET | `/api/compliance/assessment/[id]/remediation` | owner | tasks list |
| PATCH | `/api/compliance/remediation/[taskId]` | OA/CON/assignee | `{ owner?, dueDate?, status?, evidenceNote? }` |

---

## Governance modules (gated `feature:governance`)
| Method | Path | Notes |
|---|---|---|
| GET/POST/PATCH/DELETE | `/api/compliance/[id]/ropa` | RoPA entries |
| GET/POST/DELETE | `/api/compliance/[id]/data-flow` | sources + storage |
| GET/POST/PATCH/DELETE | `/api/compliance/vendors` | vendor register (org-scoped) |
| GET/POST/PATCH/DELETE | `/api/compliance/systems` | **Asset & System Inventory** |
| GET/PUT | `/api/compliance/[id]/domain/[domain]` | consent/rights/breach assessment |
| GET | `/api/compliance/[id]/maturity` | maturity result + radar |

---

## Reporting & dashboards
| Method | Path | Notes |
|---|---|---|
| GET | `/api/compliance/[id]/report.pdf` | Executive/Detailed/Management (kind=?) |
| GET | `/api/compliance/[id]/report.xlsx` | multi-sheet (checklist, risk, remediation, RoPA) |
| GET | `/api/compliance/[id]/report.docx` | policies (Phase 6) |
| GET | `/api/compliance/[id]/dashboard` | exec + audit aggregates |
| GET | `/api/compliance/[id]/heatmap` | likelihood × impact matrix |
| GET | `/api/benchmarks?framework=&industry=` | anonymised aggregates (k-anon enforced) |

---

## Consultant Workspace (Consultant tier)
| Method | Path | Notes |
|---|---|---|
| GET/POST | `/api/consultant/clients` | list / create client org + `ClientEngagement` |
| GET | `/api/consultant/clients/[orgId]` | client overview (readiness, gaps) |
| POST | `/api/assignments` | `{ userId, kind, refId, dueDate }` assign assessment/course/task |

---

## Approvals (Enterprise, gated `feature:approvals`)
| Method | Path | Notes |
|---|---|---|
| GET/POST | `/api/admin/approval-workflows` | configure maker-checker chains |
| POST | `/api/approvals` | `{ kind, targetType, targetId }` open request |
| GET | `/api/approvals` | queue for current approver |
| POST | `/api/approvals/[id]/decide` | `{ decision, comment }` → advance/lock |

---

## Regulatory Watch (future, Phase 10)
| Method | Path | Notes |
|---|---|---|
| GET | `/api/regulatory/updates` | feed for org's frameworks |
| POST | `/api/admin/regulatory` | SA publish update + impacted controls |

---

## Conventions
- **Pagination:** `?page=&pageSize=` → `{ items, total, page }`.
- **Idempotency:** subscription/webhook handlers idempotent.
- **Rate limits:** AI generate 4/min/user; report export 10/min; interview 30/min.
- **Feature gate failure:** `503 { error, upgradeTo }` so UI can show an upsell.
