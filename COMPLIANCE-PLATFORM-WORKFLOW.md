# Dataspace PrivacyOps AI — Implementation Workflow (v2)

> **What this is:** an AI-powered **DPDP Compliance, Privacy Governance, RoPA &
> Data Protection Readiness platform** — not just a checklist generator.
> Repositioned per the v2 product review (8.5 → 10 with the added governance
> modules), built inside this Next.js app.
>
> **Status:** DRAFT v2 for review. No code yet.
> **Supersedes:** v1 workflow (checklist-only). v1 task list (`COMPLIANCE-TASKS.md`)
> will be regenerated to match this once approved.

---

## 0. What changed from v1 → v2

The v1 workflow built: profiling → rule-based checklist → scoring → reports →
AI enrichment → risk register → remediation → dashboard.

v2 keeps all of that and **adds 10 governance modules + the AI Compliance
Interview**, repositioning the product from "checklist tool" to **PrivacyOps
platform**. New capabilities:

| # | New module | Why it matters | Phase |
|---|---|---|---|
| 1 | **Data Fiduciary Classification Engine** | Obligations depend on it — must run *before* the checklist | **P1 (critical)** |
| 2 | **AI Compliance Interview** | Conversational intake cuts questionnaire fatigue 70–80% | P2 |
| 3 | **AI Remediation Recommendation Engine** | Turns "control failed" into gap → fix → priority → effort → timeline → owner | P2 |
| 4 | **Data Flow Mapping** | Sources → storage → sharing; data inventory + flow diagram | P3 |
| 5 | **RoPA Generator** | Record of Processing Activities (Excel + PDF) — top consulting artifact | P3 |
| 6 | **Vendor Privacy Assessment** | Per-vendor DPA / security / data-location → vendor risk register | P3 |
| 7 | **Consent Lifecycle Assessment** | Collection → logging → withdrawal → audit trail → consent maturity score | P3 |
| 8 | **Data Principal Rights Assessment** | Access/correction/erasure/grievance/nomination → rights readiness score | P3 |
| 9 | **Breach Readiness Assessment** | IR plan, CERT-In, breach register, escalation → breach readiness score | P3 |
| 10 | **Privacy Maturity Model** | Level 1–5 current/target + effort estimate — the board-level view | P3 |
| 11 | **AI Policy Generator** | Privacy policy, retention policy, consent notice, employee notice, vendor DPA | P4 |
| 12 | **DPO Copilot + Continuous Monitoring + Evidence Repository** | Ongoing privacy ops | P4 |

---

## 1. Locked decisions (carried from v1) + 1 new strategic fork

| Decision | Status |
|---|---|
| Placement: inside this Next.js app (`/compliance`) | ✅ Locked |
| Build order: rule-based MVP first, AI second | ✅ Locked |
| Control library seeded from the 250-question xlsx | ✅ Locked |
| Stack: all Next.js (no FastAPI) | ✅ Locked |
| **Tenancy / commercial model** | ⚠️ **Re-open — see §12** |

> **The one tension to resolve:** v1 locked "single-company internal tool", but
> v2 positions this as **commercial SaaS for consulting firms** (Dataspace
> PrivacyOps AI). These pull in different directions on tenancy. **Recommendation:
> build single-company-first (P1–P4), but design every model with an `orgId`
> tenant key from day one** so the multi-tenant SaaS layer (P5) is purely
> additive, not a rewrite. Confirm in §12.

---

## 2. What we reuse (no rebuild)

| Need | Already in codebase |
|---|---|
| Auth + SSO (Azure AD, Google, Credentials, MFA-ready) | NextAuth v5 |
| Tenant key | `Organization` model + `orgId` on users |
| RBAC | `Role` enum + server-side `requireRole` |
| AI adapter (OpenAI, schema-validated, rule-only fallback) | pattern proven; `OPENAI_API_KEY` in `.env` |
| PDF | `pdf-lib` |
| Excel | dependency-free OOXML xlsx writer (built & tested) |
| Audit | `AuditLog` + `writeAudit()` |
| Rate limiting | `rateLimit` |
| Design system, i18n | `src/components/ui.tsx`, next-intl |
| Data-rights (DPDP-on-itself) | `/api/account/export` + `/delete` |
| Control library seed | the **250-question gap-assessment xlsx** |

---

## 3. Module architecture (the v2 flow)

```
                         ┌─────────────────────────────┐
                         │   1. ORGANIZATION PROFILE    │
                         │  (form  OR  AI Interview)    │
                         └──────────────┬──────────────┘
                                        ▼
                         ┌─────────────────────────────┐
                         │ 2. CLASSIFICATION ENGINE     │  ◄── NEW, critical
                         │  Fiduciary / SDF / Processor │
                         │  / Govt / Exempt             │
                         └──────────────┬──────────────┘
                                        ▼
            ┌───────────────────────────┼───────────────────────────┐
            ▼                           ▼                           ▼
   ┌────────────────┐        ┌────────────────────┐      ┌──────────────────┐
   │ 3. DATA FLOW   │        │ 4. RULE ENGINE     │      │ 5. DOMAIN         │
   │  MAPPING       │        │  applicable        │      │  ASSESSMENTS      │
   │  sources/store/│        │  controls (class-  │      │  consent / rights │
   │  sharing       │        │  aware)            │      │  / breach / vendor│
   └───────┬────────┘        └─────────┬──────────┘      └────────┬─────────┘
           ▼                           ▼                          ▼
   ┌────────────────┐        ┌────────────────────┐      ┌──────────────────┐
   │ 6. RoPA        │        │ 7. CHECKLIST +     │      │ 8. MATURITY MODEL │
   │  GENERATOR     │        │  SCORING           │      │  Level 1–5        │
   └───────┬────────┘        └─────────┬──────────┘      └────────┬─────────┘
           │                           ▼                          │
           │                 ┌────────────────────┐               │
           └────────────────►│ 9. AI LAYER        │◄──────────────┘
                             │  • interview        │
                             │  • recommendations  │
                             │  • risk rationale   │
                             │  • policy generation │
                             └─────────┬──────────┘
                                       ▼
                ┌──────────────────────────────────────────┐
                │ 10. OUTPUTS                                │
                │  Checklist · Risk Register · Remediation   │
                │  RoPA · Data Flow · Vendor Register ·       │
                │  Maturity Report · Policies · Dashboard ·   │
                │  PDF / Excel / DOCX reports                 │
                └──────────────────────────────────────────┘
```

**Engine principle stays the same:** rule engine = deterministic source of truth
for *what applies*; AI = personalisation, recommendations, narrative, generation.
AI is always grounded in the control library + DPDP sections, schema-validated,
with rule-only fallback. AI never invents section numbers, penalties, or controls.

---

## 4. Domain model (Prisma) — grouped by phase

### Core (P0–P1)
```
Organization (exists)            ── tenant key (orgId everywhere, for P5)
CompanyProfile                   ── org details + regulatory flags + customer/data-subject types
Classification                   ── NEW: role, isSDF, isProcessor, isGovt, exemptions[], rationale
Assessment                       ── status, overallScore, maturityLevel, executiveSummary, roadmap
AssessmentScope                  ── departments[], dataCategories[], processingActivities[], thirdPartyTypes[]
Control (seeded from xlsx)       ── code, category, title, dpdpChapter/Section, applicabilityRules, riskWeight…
AssessmentItem                   ── control instance: status, score, riskRating, + remediation fields
Catalogs: Department, DataCategory, ProcessingActivity, ThirdPartyType
```

### AI + Risk (P2)
```
InterviewSession                 ── NEW: transcript[], state(JSON), status — the AI Compliance Interview
RiskFinding                      ── riskRating, description, mitigation
(AssessmentItem extended)        ── + recommendation, priority, effortLevel, timelineDays, ownerRole  (AI Remediation Engine)
```

### Governance modules (P3)
```
DataFlowSource                   ── NEW: type (website/app/crm/hrms/erp/email/callcenter), name, dataCategories[]
DataFlowStorage                  ── NEW: type (aws/azure/gcp/onprem), name, location
Vendor                           ── NEW: name, type, processesPII, dpaSigned, securityAssessed, dataLocation, riskRating
RopaEntry                        ── NEW: department, dataCategories[], purpose, legalBasis, retention, recipients[], crossBorder, owner
DomainAssessment                 ── NEW: domain (consent|rights|breach), responses(JSON), maturityScore
MaturityResult                   ── NEW: currentLevel(1–5), targetLevel, byDimension(JSON), estimatedEffortMonths
```

### Premium (P4)
```
GeneratedPolicy                  ── NEW: type (privacy_policy|retention|consent_notice|employee_notice|vendor_dpa), content, format
Evidence                         ── NEW: assessmentItemId, fileUrl, uploadedAt  (Evidence Repository)
CopilotThread / CopilotMessage   ── NEW: DPO Copilot chat
MonitoringSchedule               ── NEW: cadence, nextRunAt  (Continuous Compliance Monitoring)
```

**Enums:** `FiduciaryRole` (data_fiduciary | significant_data_fiduciary |
data_processor | govt_entity | exempt), `AssessmentStatus`, `ItemStatus`,
`RiskRating`, `RemediationStatus`, `Priority`, `EffortLevel`, `MaturityLevel`
(L1_ad_hoc … L5_optimized), `PolicyType`, `Domain`.

---

## 5. Module specs (the new ones)

### 5.1 Data Fiduciary Classification Engine `(P1, critical)`
- **Input:** company profile + regulatory flags + data categories + volume.
- **Rule logic (deterministic):** Government entity → `govt_entity` (+ exemption
  controls); processes-on-behalf-of-others → `data_processor`; high volume /
  sensitive data / notified → flag `significant_data_fiduciary` (extra s.10
  duties: DPO, DPIA, audit); narrow s.17 exemptions → flag `exempt` areas;
  default → `data_fiduciary`.
- **Output:** `Classification` record + a plain-English rationale. **Gates the
  rule engine** — SDF/processor/govt change which controls apply.
- **AI role:** writes the rationale narrative; rule decides the classification.

### 5.2 AI Compliance Interview `(P2)`
- **Concept:** conversational, adaptive intake instead of the 250-question form.
  AI asks one question at a time, branches on answers, and incrementally fills a
  structured `state` (profile + scope + data flow + vendors).
- **Mechanics:** each turn the LLM returns `{ nextQuestion, stateUpdates,
  done }`, schema-validated. When `done`, the accumulated state feeds the same
  pipeline (classification → rules → checklist → RoPA → risk).
- **Fallback:** the static wizard form is always available; the interview is an
  alternative front door, not a replacement.
- **Value:** ~70–80% less intake fatigue; auto-populates RoPA + vendor register
  + data flow as a side effect of the conversation.

### 5.3 AI Remediation Recommendation Engine `(P2)`
- Upgrades each failed/partial control from a status to an action card:
  `{ gap, recommendation, priority (High/Med/Low), effort (Low/Med/High),
  timeline (e.g. 30 days), owner (e.g. Legal + IT) }`.
- Stored on `AssessmentItem`; surfaced in the remediation tracker + reports +
  the AI-generated roadmap. This is the "consulting assistant" layer.

### 5.4 Data Flow Mapping `(P3)`
- Capture **sources** (website/app/CRM/HRMS/ERP/email/call-center), **storage**
  (AWS/Azure/GCP/on-prem + location), **sharing** (vendors).
- **Outputs:** Personal Data Inventory, a Data Flow Diagram (rendered SVG +
  exportable), and a Third-Party Register. High audit value.

### 5.5 RoPA Generator `(P3)`
- Auto-builds Record of Processing Activities from profile + departments + data
  flow: `Department | Data | Purpose | Legal Basis | Retention | Recipients |
  Cross-border | Owner`.
- **Outputs:** RoPA Excel + RoPA PDF. AI fills purpose/legal-basis/retention
  suggestions; user edits. Premium consulting artifact.

### 5.6 Vendor Privacy Assessment `(P3)`
- Per vendor (AWS, Azure, Zoho, Salesforce, Razorpay…): processes PII?
  DPA signed? security assessment done? data location known? → **Vendor Privacy
  Risk Register** with per-vendor risk rating.

### 5.7 Domain Assessments + Maturity `(P3)`
- **Consent Lifecycle:** collection channels, logging fields (timestamp/IP/
  purpose), withdrawal (available/automated/SLA), audit trail → **consent
  maturity score**.
- **Data Principal Rights:** per right (access/correction/erasure/grievance/
  nomination): process exists? SLA defined? tooling? evidence? → **rights
  readiness score**.
- **Breach Readiness:** IR plan, CERT-In process, DPDP notification, breach
  register, escalation matrix → **breach readiness score** + breach response
  checklist.
- **Privacy Maturity Model:** rolls all scores into **Level 1–5** (Ad Hoc →
  Optimized), with current level, target level, and estimated effort
  ("Current: L2, Target: L4, ~4 months"). The board-level view.

### 5.8 AI Policy Generator `(P4)`
- Generates editable drafts: Privacy Policy, Data Retention Policy, Consent
  Notice, Employee Privacy Notice, Vendor DPA checklist — grounded in the
  profile + DPDP. Export PDF/DOCX. High-ROI premium feature.

### 5.9 DPO Copilot + Monitoring + Evidence `(P4)`
- **DPO Copilot:** grounded chatbot answering DPDP questions in the org's
  context. **Continuous Monitoring:** scheduled re-assessment reminders + drift
  detection. **Evidence Repository:** file uploads attached to controls
  (needs object storage — see §12).

---

## 6. Scoring & maturity

- **Control:** Implemented 100 / Partial 50 / Not Implemented 0 / N/A excluded.
- **Category score** = Σ scores / Σ max × 100.
- **Domain scores** (consent / rights / breach / vendor) = own questionnaires.
- **Overall readiness** = weighted average of category + domain scores.
- **Maturity Level (1–5)** = banded mapping of overall + domain coverage +
  evidence presence (e.g. L1 <30%, L2 30–50, L3 50–70, L4 70–90, L5 >90 with
  evidence). Effort estimate derived from open high-priority gaps.

---

## 7. Reports (expanded)

| Report | Format | Phase |
|---|---|---|
| Executive Summary (score, classification, key risks, maturity) | PDF | P1/P2 |
| Detailed Assessment (checklist + gaps + AI recommendations) | PDF/Excel | P1/P2 |
| Management Report (priority actions, effort, timeline) | PDF | P2 |
| **RoPA** | Excel + PDF | P3 |
| **Data Flow Diagram + Inventory** | PDF (SVG) + Excel | P3 |
| **Vendor Privacy Risk Register** | Excel | P3 |
| **Privacy Maturity Report** (L1–5, roadmap to target) | PDF | P3 |
| **Generated Policies** | PDF/DOCX | P4 |

PDF via `pdf-lib`; Excel via the custom writer; DOCX via the same OOXML technique
(or `docx` pkg) in P4.

---

## 8. Routes (v2 surface)

```
/compliance                         dashboard (scores, maturity, charts)
/compliance/new                     intake — wizard  OR  AI interview toggle
/compliance/interview               AI Compliance Interview (chat)
/compliance/[id]                    assessment shell + tabs
  /checklist                        controls + status + AI recommendations
  /classification                   fiduciary classification result
  /data-flow                        sources/storage/sharing + diagram
  /ropa                             RoPA table + export
  /vendors                          vendor privacy register
  /consent | /rights | /breach      domain assessments
  /maturity                         maturity model + roadmap
  /risk                             risk register
  /remediation                      remediation tracker (+ evidence in P4)
  /reports                          all downloads
/compliance/policies                AI policy generator (P4)
/compliance/copilot                 DPO Copilot (P4)
/admin/controls                     control library CRUD (Super Admin)

API: /api/compliance/{profile,assessment,classify,item,interview,generate,
     data-flow,ropa,vendors,domain,maturity,policy,[id]/report.{pdf,xlsx,docx}}
```

---

## 9. Phased delivery (v2)

Each phase ships green (typecheck·lint·test·build) and is independently useful.

### Phase 0 · Foundations — ~1 day
Schema (all P0–P1 models + enums, **with `orgId` on every model**), seed control
library from xlsx, seed catalogs.

### Phase 1 · Rule-based MVP + Classification — ~3 days
Profiling wizard → **Classification Engine** → classification-aware rule engine →
checklist + scoring → PDF/Excel reports → basic dashboard. *No AI yet.*

### Phase 2 · AI Intelligence Layer — ~2.5 days
AI Compliance Interview · AI control enrichment · **AI Remediation Recommendation
Engine** · Risk Register · Remediation Tracker · AI-enhanced reports.
(Rule-only fallback throughout.)

### Phase 3 · Privacy Governance (PrivacyOps depth) — ~4 days
Data Flow Mapping (+ diagram) · RoPA Generator · Vendor Privacy Assessment ·
Consent/Rights/Breach domain assessments · Privacy Maturity Model · dashboard
charts (heatmap, risk donut, maturity radar) · governance reports.

### Phase 4 · Premium & Automation — ~3 days
AI Policy Generator · DPO Copilot · Continuous Monitoring · Evidence Repository ·
DOCX reports · admin control-library CRUD · audit logs · DPDP-on-itself.

### Phase 5 · Multi-tenant SaaS layer — ~2.5 days *(only if going commercial)*
Consultant → many client companies, client management UI, per-tenant scoping &
branding, RBAC roles (Consultant/Client), billing hooks. Additive because `orgId`
exists from P0.

**Rough total:** ~13.5 days for P0–P4; +2.5 for the SaaS layer.

---

## 10. AI guardrails (unchanged, apply to every AI module)
- Send only structured profile/scope/control metadata — never raw personal data.
- Section numbers, penalties, evidence, control text always from the DB — never
  from the model.
- JSON-schema-validated output (Zod); rule-only fallback on any failure/no key.
- Rate-limited; explicit user-triggered generation; capped tokens; batched.
- "Awareness tooling, not legal advice" on every artifact.

---

## 11. DPDP-on-itself
The platform holds clients' organisational data — so it honours the same rights:
export + delete of `CompanyProfile`/`Assessment`/RoPA/vendor data, audit trail on
every change, evidence files access-controlled and signed.

---

## 12. Decisions to confirm before build

| # | Decision | Recommended default |
|---|---|---|
| A | **Tenancy/commercial:** single-company now but `orgId`-ready for a later SaaS layer (P5)? | Yes — design multi-tenant-ready, build single-company first |
| B | **AI Interview vs form:** ship the **form** in P1 and add the **AI interview** in P2 as an alternative front door? | Yes — form first (works without AI), interview second |
| C | **Scope of P3 governance modules:** all six (data-flow, RoPA, vendor, consent, rights, breach, maturity)? Or a subset first? | All — they're the differentiator; but can split P3 into 3a/3b if you want earlier checkpoints |
| D | **Policy Generator** in P4 or pulled earlier (high ROI)? | P4 default; can promote to P2 if it's a top sales hook |
| E | **Evidence storage** provider (P4)? | Cloudflare R2 or S3; local disk for dev |
| F | **Charts lib** | `recharts` |
| G | **DOCX** | P4, via OOXML writer or `docx` pkg |

---

## 13. Next step
On approval of this v2 workflow, I'll **regenerate `COMPLIANCE-TASKS.md`** to match
(it currently reflects v1's checklist-only scope) — expanding it with the
classification engine, interview, remediation engine, and all six governance
modules, fully dependency-wired by phase.

Say **"approve v2"** (and confirm §12) and I'll rebuild the task list; then
**"go"** to start Phase 0.
