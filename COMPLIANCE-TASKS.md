# DPDP Compliance Assessment Platform — Detailed Task List

> **Created:** 2026-06-07
> **Workflow ref:** `COMPLIANCE-PLATFORM-WORKFLOW.md`
> **Status:** Pending — awaiting go-ahead to build
>
> **Locked decisions:**
> - Placement: inside this Next.js app at `/compliance`
> - Build order: Rule-based MVP first (Phase 1) → AI in Phase 2
> - Tenancy: single-company (one org assesses itself)
> - Control library: seeded from the 250-question gap-assessment xlsx

---

## Phase overview

| Phase | Focus | Tasks | Est. |
|---|---|---|---|
| **P0** | Foundations — schema + seed | #8–9 | 0.5 days |
| **P1** | Rule-based MVP — profiling, checklist, scoring, reports, dashboard | #10–19 | 2.5 days |
| **P2** | AI engine + risk register | #20–25 | 1.5 days |
| **P3** | Remediation tracker + charts | #26–29 | 1 day |
| **P4** | Hardening — admin CRUD, audit logs, DPDP rights, final verification | #30–33 | 1 day |
| **Total** | | 26 tasks | ~6.5 days |

---

## Dependency graph (unblocked → blocked)

```
#8 ──► #9 ──┬──► #10
             ├──► #11 ──┐
             └──► #12 ──┼──► #13 ──► #14 ──┬──► #15 ──┐
                         │                   ├──► #16 ──┼──► #17 ──┐
                         │                   └──► #18 ──┘          │
                         │                                          ▼
                         └────────────────────────────────────► #19 (P1 verify)
                                                                     │
                                                              ┌──────┘
                                                              ▼
                                                         #20 (AI layer)
                                                          ├──► #21 ──┐
                                                          └──► #22 ──┼──► #23 ──┐
                                                                     └──► #24 ──┼──► #25 (P2 verify)
                                                                                │
                                                                         ┌──────┘
                                                                         ├──► #26 ──┐
                                                                         ├──► #27 ──┼──► #29 (P3 verify)
                                                                         └──► #28 ──┘
                                                                                     │
                                                                              ┌──────┘
                                                                              ├──► #30 ──┐
                                                                              ├──► #31 ──┼──► #33 (Final)
                                                                              └──► #32 ──┘
```

---

## Phase 0 — Foundations

---

### Task #8 · P0-1 — Prisma schema: all new models + enums
**Status:** `pending` · **Blocked by:** nothing — ready to start
**File:** `prisma/schema.prisma`

**Enums to add:**
- `AssessmentStatus`: `draft | in_progress | completed`
- `ItemStatus`: `implemented | partial | not_implemented | na`
- `RiskRating`: `high | med | low`
- `RemediationStatus`: `open | in_progress | closed`

**Models to add:**

| Model | Key fields |
|---|---|
| `Control` | code, category, title, description, dpdpChapter, dpdpSection, evidence, verificationProcedure, owner, riskWeight, penaltyExposure, department, frequency, applicabilityRules Json, frameworkRefs String[] |
| `CompanyProfile` | userId, name, industrySector, businessNature, registeredOffice, employeeBand, revenueBand, website, rbiRegulated, sebiRegulated, irdaiRegulated, telecom, healthcare, govtEntity, customerType, dataSubjectCategories String[] |
| `Assessment` | companyProfileId, status AssessmentStatus, overallScore Int, executiveSummary Text?, roadmap Json?, createdAt, completedAt? |
| `AssessmentScope` | assessmentId, departments String[], dataCategories String[], processingActivities String[], thirdPartyTypes String[] |
| `AssessmentItem` | assessmentId, controlId, applicable Boolean, applicabilityReason, status ItemStatus, score Int, riskRating RiskRating, riskReason Text?, guidance Text?, gapQuestion Text?, owner?, targetDate?, remediationStatus RemediationStatus, evidenceNote Text?, notes Text?, aiGenerated Boolean, order Int |
| `RiskFinding` | assessmentId, controlId, riskRating RiskRating, title, description Text, mitigation Text?, aiGenerated Boolean |
| `Report` | assessmentId, format String, generatedAt |
| `Department` | key, label, order (catalog) |
| `DataCategory` | key, label, order (catalog) |
| `ProcessingActivity` | key, label, order (catalog) |
| `ThirdPartyType` | key, label, order (catalog) |

**Completion:** `npx prisma db push && npx prisma generate` → `npm run typecheck` passes.

---

### Task #9 · P0-2 — Seed script: 250 Controls + 4 catalogs from xlsx
**Status:** `pending` · **Blocked by:** #8
**Files:** `prisma/seed.ts`

**Source:** `~/Downloads/Checklist_for_Gap_Assessment_-DPDP_updated (1).xlsx`

**xlsx → Control field mapping:**

| xlsx column | Control field |
|---|---|
| Q# | `code` |
| Control Area | `category` (normalise 28 areas → 7; see mapping below) |
| Audit Question | `title` |
| Easy Description | `description` |
| Primary Evidence Required | `evidence` |
| DPDP Reference | `frameworkRefs[]` |
| DPDP Act Chapter | `dpdpChapter` |
| DPDP Act Section / Clause | `dpdpSection` |
| Verification Procedure | `verificationProcedure` |
| Responsible Owner | `owner` |
| Risk if Non-Compliant | `riskWeight` |
| Penalty Exposure | `penaltyExposure` |
| Department | `department` |
| Review Frequency | `frequency` |
| Applicability | seed `applicabilityRules` JSON stub |

**28-area → 7-category normalisation:**

| Target category | xlsx areas included |
|---|---|
| `Governance` | Governance, Documentation, Quality, Privacy by Design, PbD |
| `Consent` | Consent, Notice, Consent Manager, State Purpose, UI |
| `DataPrincipalRights` | Rights, Grievance Mechanism |
| `Security` | Security, IT Controls, Data Minimisation, Data Accuracy |
| `Vendor` | Vendor |
| `Incident` | Breach |
| `Retention` | Retention, Inventory |
| *(Others → nearest)* | Training→Governance, Audit→Governance, Exemption→Governance, SDF→Governance, Transfer→Vendor, DPB→Incident, Children→Security, Disability→Security |

**Catalogs to seed:**
- `Department`: HR, Finance, Legal, Compliance, IT, Information Security, Operations, Customer Support, Marketing, Sales, Procurement, Administration
- `DataCategory`: Name, Address, Email, Mobile Number, PAN, Aadhaar, Passport, Bank Details, Health Information, Biometrics, Location Data, Device Information
- `ProcessingActivity`: Collection, Storage, Transfer, Sharing, Analytics, Marketing, Profiling, Archiving, Deletion
- `ThirdPartyType`: Cloud Providers, Payroll Vendors, CRM Systems, Marketing Platforms, Outsourcing Partners

**Completion:** `npm run db:seed` succeeds → `SELECT category, count(*) FROM "Control" GROUP BY category` shows 7 rows summing to 250.

---

## Phase 1 — Rule-based MVP

---

### Task #10 · P1-1 — Profiling wizard UI at `/compliance/new`
**Status:** `pending` · **Blocked by:** #9
**Files:** `src/app/[locale]/compliance/new/page.tsx`, `src/components/compliance/ProfilingWizard.tsx`

**3-step wizard:**

**Step 1 — Company details:**
- Name, Industry Sector (dropdown), Business Nature (text), Registered Office, Employee Band (`<50 / 50-250 / 250-1000 / 1000+`), Revenue Band, Website
- Regulatory flags: RBI / SEBI / IRDAI regulated, Telecom, Healthcare, Government Entity (checkboxes)
- Customer type: B2B / B2C / Both (radio)
- Data subject categories: Employees / Customers / Vendors / Partners / Contractors (multi-checkbox)

**Step 2 — Departments:**
- Checkbox grid loaded from `Department` catalog (12 options)

**Step 3 — Data processing:**
- Data categories: 12 checkboxes from `DataCategory` catalog
- Processing activities: 9 checkboxes from `ProcessingActivity` catalog
- Third-party types: 5 checkboxes from `ThirdPartyType` catalog
- Notes: textarea (optional)

**Behaviour:**
- Progress indicator at top (Step 1 of 3)
- Next / Back / Generate Assessment buttons
- On submit: `POST /api/compliance/profile` → `POST /api/compliance/assessment` → redirect to `/compliance/[id]/checklist`

---

### Task #11 · P1-2 — API: `POST /api/compliance/profile` + `POST /api/compliance/assessment`
**Status:** `pending` · **Blocked by:** #9
**Files:** `src/app/api/compliance/profile/route.ts`, `src/app/api/compliance/assessment/route.ts`

**`POST /profile`:** Zod-validate wizard Step 1 fields → upsert `CompanyProfile` for current user → return `{ profileId }`.

**`POST /assessment`:** Zod-validate scope (departments[], dataCategories[], processingActivities[], thirdPartyTypes[]) → create `Assessment` (status: `in_progress`) + `AssessmentScope` → call `selectApplicableControls(profile, scope)` from `rules.ts` → bulk-create `AssessmentItem` rows (one per applicable control, initial status: `not_implemented`, score: 0, riskRating from control metadata) → return `{ assessmentId }`.

Both routes: `getCurrentUser()` auth gate + `writeAudit()` on create.

---

### Task #12 · P1-3 — Rule engine: `src/lib/compliance/rules.ts`
**Status:** `pending` · **Blocked by:** #9
**Files:** `src/lib/compliance/rules.ts`, `src/lib/compliance/rules.test.ts`

**Export:** `selectApplicableControls(profile, scope): Control[]`

**Logic:**
- Always include: Governance baseline, Notice, Consent, Rights, Security, Breach, Retention
- Conditionals:

| Trigger | Controls activated |
|---|---|
| `dataCategories` includes aadhaar / biometrics | High-risk security + separate-consent controls |
| `dataCategories` includes pan / bankDetails / health | Sensitive data controls |
| `dataSubjectCategories` includes children | Section 9 parental consent controls |
| `thirdPartyTypes.length > 0` | Vendor / processor management controls |
| `processingActivities` includes marketing | Marketing consent + opt-out controls |
| `processingActivities` includes transfer | Cross-border (Section 16) controls |
| `profile.rbiRegulated` | RBI Cyber Security controls |
| `profile.sebiRegulated` | SEBI Cyber Security controls |
| `profile.healthcare` | Health sector controls |
| `profile.govtEntity` | Exemption review controls |
| `departments` includes HR | Employee data processing controls |
| `departments` includes IT / InfoSec | Technical security controls |
| `departments` includes Marketing | Profiling + opt-out controls |

**Also export:** `getRiskRating(control, profile, scope): RiskRating`
- High: aadhaar / biometrics / large DB (employeeBand: 1000+)
- Medium: marketing / CRM / analytics
- Low: basic contact / basic HR

**Tests:** 100% branch coverage on every conditional. `npm run test` must pass.

---

### Task #13 · P1-4 — Scoring: `src/lib/compliance/score.ts`
**Status:** `pending` · **Blocked by:** #12
**Files:** `src/lib/compliance/score.ts`, `src/lib/compliance/score.test.ts`

**Exports:**
- `computeItemScore(status: ItemStatus): number | null` → implemented=100, partial=50, not_implemented=0, na=null
- `computeCategoryScore(items: AssessmentItem[]): number` → `sum(scores) / sum(max) × 100`, N/A excluded
- `computeOverallScore(byCategory: Map<string, AssessmentItem[]>): number` → weighted average, weight = count of non-NA items per category
- `computeScoreSummary(items: AssessmentItem[]): ScoreSummary` → `{ overall, byCategory[{category, score, total, done}], openGaps, highRiskOpen }`
- `updateAssessmentScore(assessmentId: string): Promise<void>` → reads all items, computes summary, writes to `Assessment.overallScore`

Call `updateAssessmentScore` at the end of every `PATCH /api/compliance/item`.
Unit-test all helpers in `score.test.ts`.

---

### Task #14 · P1-5 — Checklist view + `PATCH /api/compliance/item`
**Status:** `pending` · **Blocked by:** #11, #12, #13
**Files:** `src/app/[locale]/compliance/[id]/checklist/page.tsx`, `src/components/compliance/ChecklistView.tsx`, `src/app/api/compliance/item/route.ts`

**UI:**
- Breadcrumb: Compliance > Assessment > Checklist
- Assessment header: company name, overall score pill (red/amber/green), mode badge (Rule-based / AI-enhanced), "Download" dropdown (PDF, Excel)
- 7 collapsible category sections; each with score bar + implemented/total count
- Per control row: code badge, title, DPDP section badge, risk badge, status selector (Implemented / Partial / Not Implemented / N/A), notes textarea
- Row background: green (implemented), amber (partial), red (not_implemented), grey (na)
- Optimistic status updates; debounced notes save

**PATCH `/api/compliance/item`:**
- Body: `{ itemId, status?, notes?, owner?, targetDate?, remediationStatus?, evidenceNote? }`
- Auth + ownership check (item → assessment → userId)
- Update `AssessmentItem` → call `updateAssessmentScore` → return `{ categoryScore, overall }`

---

### Task #15 · P1-6 — PDF report: `report-pdf.ts` + `/api/compliance/[id]/report.pdf`
**Status:** `pending` · **Blocked by:** #14
**Files:** `src/lib/compliance/report-pdf.ts`, `src/app/api/compliance/[id]/report.pdf/route.ts`

**3-section PDF (A4 portrait, pdf-lib):**

**(A) Executive Summary:** company name, industry, date, overall score (large), category score table (7 rows), top 3 risks.

**(B) Detailed Assessment:** for each category — category header, score, list of controls with: ✓/~/ ✗ icon, title, DPDP section, status, notes. Page-break between categories.

**(C) Management Report:** top 10 open gaps by risk, risk register table (high-risk items), remediation progress table.

**Styling:** violet `#5624d0` header, Helvetica/Bold/Italic, page numbers, footer: *"Awareness tooling based on DPDP Act, 2023 — not legal advice."*

**Route:** auth + ownership → `buildCompliancePdf(assessment)` → stream as `application/pdf`, filename `dpdp-assessment-[company]-[date].pdf` → record `Report` row.

---

### Task #16 · P1-7 — Excel report: `report-xlsx.ts` + `/api/compliance/[id]/report.xlsx`
**Status:** `pending` · **Blocked by:** #14
**Files:** `src/lib/xlsx.ts` (restore), `src/lib/compliance/report-xlsx.ts`, `src/app/api/compliance/[id]/report.xlsx/route.ts`

**Restore `src/lib/xlsx.ts`** — the dependency-free OOXML writer (store-only ZIP + CRC32 + inline strings + frozen bold violet header). Already built and validated.

**4-sheet workbook:**

| Sheet | Contents |
|---|---|
| Summary | Company profile rows, score by category table, risk count breakdown (High/Med/Low) |
| Full Checklist | All applicable controls: Q#, Area, Title, Description, Evidence, DPDP Section, Applicable to you (Yes/No), Status, Score, Risk Rating, Notes, Owner, Target Date, Remediation Status |
| Risk Register | High + medium items: code, title, risk rating, risk reason, DPDP section, mitigation |
| Remediation Tracker | Open + in_progress items: control, gap description, owner, target date, status |

**Route:** auth + ownership → `buildComplianceXlsx(assessment)` → stream as `.xlsx` → record `Report` row.

---

### Task #17 · P1-8 — Reports page + download UI
**Status:** `pending` · **Blocked by:** #15, #16
**Files:** `src/app/[locale]/compliance/[id]/reports/page.tsx`

- Assessment summary (company, date, score, mode badge)
- List of past `Report` rows (format badge, generated timestamp, download link)
- Two action buttons: "Download PDF" and "Download Excel" (client wrappers with loading state)
- Wire "Download" dropdown in `ChecklistView` header to PDF/Excel API routes

---

### Task #18 · P1-9 — Compliance dashboard: `/compliance`
**Status:** `pending` · **Blocked by:** #13, #14
**Files:** `src/app/[locale]/compliance/page.tsx`, `src/components/compliance/ComplianceDashboard.tsx`

**Empty state:** "Start your DPDP assessment" CTA → `/compliance/new`

**With assessment — widgets (CSS only, no charts yet):**
- DPDP Readiness Score: large number, colour-coded (`<40%` red, `40-70%` amber, `>70%` green)
- Category breakdown: 7 rows — category name + `<Progress>` bar (score %) + implemented/total
- Open Gaps: 3 count cards — High / Medium / Low risk
- High-Risk Findings: top 5 `not_implemented` items with `riskRating=high`
- Remediation Progress: % closed
- Last assessment date + Continue / New Assessment buttons

**Navbar:** add `{ href: "/compliance", label: t("compliance") }` to logged-in links (after "Learn"). Add `Nav.compliance` key to `messages/en.json` (`"Compliance"`) and `messages/hi.json` (`"अनुपालन"`).

---

### Task #19 · P1-10 — Phase 1 verification
**Status:** `pending` · **Blocked by:** #10, #17, #18

```bash
npm run format && npx eslint && npx tsc --noEmit && npm run test && npm run build
```

**E2E checks (authenticated as test@test.com):**
1. `POST /api/compliance/profile` → 200
2. `POST /api/compliance/assessment` → 200, `AssessmentItem` rows exist in DB
3. `PATCH /api/compliance/item` (5 items, mixed statuses) → scores update in response
4. `GET /api/compliance/[id]/report.pdf` → 200, valid PDF (`unzip -t`)
5. `GET /api/compliance/[id]/report.xlsx` → 200, valid xlsx, 4 sheets
6. `GET /en/compliance` → 200, score + category bars render
7. `GET /en/compliance/new` → 200, wizard step 1 renders

---

## Phase 2 — AI Engine + Risk Register

---

### Task #20 · P2-1 — AI compliance layer: `src/lib/compliance/ai.ts`
**Status:** `pending` · **Blocked by:** #19
**Files:** `src/lib/compliance/ai.ts`

**Provider-agnostic OpenAI adapter (same pattern as before).**

**Input:** structured `CompanyProfile` + `AssessmentScope` + applicable `Control[]` — never raw personal data.

**Two batched calls:**

**(A) Per-control enrichment (batches of ~30):**
Output per control: `{ controlId, guidance, gapQuestion, riskReason }`
- `guidance`: department-specific, what to actually do
- `gapQuestion`: what auditor should look for
- `riskReason`: why this is High/Med/Low for this specific company

**(B) Assessment-level:**
Output: `{ executiveSummary, roadmap[{ phase, title, controls[], rationale }] }`

**Guardrails:**
- Section numbers, evidence, penalties always from `Control` DB records — never from model
- JSON-schema validated (Zod), strict `response_format`
- 60s timeout per call; graceful `null` return on any failure (caller uses rule-only)
- Logs errors, never throws to caller
- `OPENAI_API_KEY` checked at start; returns `null` immediately if absent

**Export:** `enrichAssessment(profile, scope, controls): Promise<EnrichmentResult | null>`

---

### Task #21 · P2-2 — `POST /api/compliance/[id]/generate`
**Status:** `pending` · **Blocked by:** #20
**Files:** `src/app/api/compliance/[id]/generate/route.ts`

- Auth + ownership check
- Rate-limit: 4 calls/user/minute (`rateLimit` helper)
- Load `CompanyProfile` + `AssessmentScope` + all `AssessmentItem[]` with controls
- Call `enrichAssessment()`:
  - **Hybrid (AI succeeds):** update each `AssessmentItem.guidance`, `.gapQuestion`, `.riskReason`, `.aiGenerated=true`; update `Assessment.executiveSummary`, `.roadmap`; call `createRiskFindings()` with AI mitigation text; return `{ mode: "hybrid", itemsEnriched: N }`
  - **Rule-only (AI fails/no key):** return `{ mode: "rule", itemsEnriched: 0 }` — assessment fully usable as-is
- `writeAudit(userId, "compliance.assessment.generate", assessmentId, { mode })`
- UI: "Enhance with AI" button on assessment header, fires this route, loading toast ("AI is personalising your assessment…"), mode badge updates after

---

### Task #22 · P2-3 — Risk engine: `src/lib/compliance/risk.ts` + `RiskFinding` rows
**Status:** `pending` · **Blocked by:** #20
**Files:** `src/lib/compliance/risk.ts`, `src/lib/compliance/risk.test.ts`

**Rule-based rating (deterministic):**

| Risk Level | Triggers |
|---|---|
| **High** | Aadhaar, Biometrics, PAN, Bank Details, Health data; employeeBand `1000+`; likelySDF |
| **Medium** | Marketing data, CRM, Analytics/Profiling, Vendor-shared data, Location data |
| **Low** | Basic Name/Email/Address/Phone, basic employee records, archiving |

**Export:** `createRiskFindings(assessmentId, aiMitigations?: Map<string, string>): Promise<void>`
- For each `AssessmentItem` with `riskRating: high | med`, upsert a `RiskFinding`
- `mitigation` field: AI text if available, else control's `riskWeight` description
- Called at end of `POST /api/compliance/assessment` (rule-based) and `POST /api/compliance/[id]/generate` (AI-enhanced)

Unit-test rating rules in `risk.test.ts` — every trigger branch.

---

### Task #23 · P2-4 — Risk register view: `/compliance/[id]/risk`
**Status:** `pending` · **Blocked by:** #21, #22
**Files:** `src/app/[locale]/compliance/[id]/risk/page.tsx`, `src/components/compliance/RiskRegister.tsx`

**UI:**
- Summary cards: High / Medium / Low risk finding counts; count not yet addressed
- Risk register table (sorted High → Medium → Low): Risk badge, Control Code, Title, DPDP Section, Risk Description, Mitigation, Current Status
- Each row expandable to full mitigation text
- Mode badge: "AI-enhanced" / "Rule-based"
- "Enhance with AI" button (if not yet enriched) → fires `/[id]/generate`

---

### Task #24 · P2-5 — AI-enhanced PDF + Excel
**Status:** `pending` · **Blocked by:** #21, #22
**Files:** `src/lib/compliance/report-pdf.ts`, `src/lib/compliance/report-xlsx.ts`

**PDF additions (when `aiGenerated=true`):**
- Executive Summary section: uses `Assessment.executiveSummary`
- Roadmap section: Phase 1/2/3 grouped actions from `Assessment.roadmap` JSON
- Risk Register page: includes `RiskFinding.mitigation` (AI text)
- Per-control: shows `AssessmentItem.guidance` if present

**Excel additions:**
- Sheet 2 (Checklist): + "AI Guidance" column + "Gap Question" column
- Sheet 3 (Risk): + "AI Mitigation" column
- Sheet 1 (Summary): + executive summary block + roadmap phases

**Fallback:** if no AI content, columns show "—". No errors, no missing sheets.

---

### Task #25 · P2-6 — Phase 2 verification
**Status:** `pending` · **Blocked by:** #23, #24

```bash
npm run format && npx eslint && npx tsc --noEmit && npm run test && npm run build
```

**E2E checks:**
1. With `OPENAI_API_KEY`: generate → `mode=hybrid`, `AssessmentItem.guidance` set, PDF includes roadmap section, Excel has "AI Guidance" column
2. Without key (rename temporarily): generate → `mode=rule`, no errors, PDF/Excel still download cleanly
3. Verify no hallucinated DPDP sections: all section refs in reports match `Control.dpdpSection` in DB
4. Rate limit: 5th generate call in 60s → 429
5. Risk register: high-risk items present, mitigation text populated

---

## Phase 3 — Remediation Tracker + Charts

---

### Task #26 · P3-1 — Remediation tracker: `/compliance/[id]/remediation`
**Status:** `pending` · **Blocked by:** #25
**Files:** `src/app/[locale]/compliance/[id]/remediation/page.tsx`, `src/components/compliance/RemediationTracker.tsx`

**UI (table view, sorted by risk — High first):**
- Shows all `AssessmentItem` where `status=partial` or `not_implemented`
- Per-item inline editable: Owner (text input), Target Date (date input), Remediation Status (Open / In Progress / Closed select), Evidence Note (textarea)
- Summary header: Open / In Progress / Closed counts + progress bar
- Closed items toggle (show/hide)
- Optimistic updates via `PATCH /api/compliance/item`

**PATCH extension:** add `owner`, `targetDate`, `remediationStatus`, `evidenceNote` fields to the existing item PATCH route — already structured to accept them.

Wire remediation % into the dashboard progress widget.

---

### Task #27 · P3-2 — Dashboard charts (recharts)
**Status:** `pending` · **Blocked by:** #25
**Files:** `src/components/compliance/ComplianceDashboard.tsx`, `package.json` (add `recharts`)

**Dependency:** `npm install recharts`

**Charts (all `"use client"`, wrapped in `ResponsiveContainer`):**

| Chart | Type | Data |
|---|---|---|
| Compliance Heatmap | Grid / custom SVG | 7 categories × (High/Med/Low) risk — cell coloured by score |
| Risk Distribution | `PieChart` | Proportion High / Medium / Low risk findings |
| Remediation Progress | `BarChart` | Per-category: Open / In Progress / Closed stacked bars |

**Styling:** matches design system — primary `#5624d0`, amber, green. CSS-var aware. Responsive.

---

### Task #28 · P3-3 — Assessment shell + tab navigation layout
**Status:** `pending` · **Blocked by:** #25
**Files:** `src/app/[locale]/compliance/[id]/layout.tsx`, `src/app/[locale]/compliance/[id]/page.tsx`

**`layout.tsx` (server, `requireUser`, ownership check):**
- Load `Assessment` + `CompanyProfile`
- Page header: company name, industry, assessment date, overall score badge (coloured), mode badge
- Tab nav: **Checklist | Risk Register | Remediation | Reports** — `aria-current="page"` on active
- "Enhance with AI" button (if `mode=rule`) in header
- "← Back to Compliance" breadcrumb
- Mobile: tabs scroll horizontally on small screens

**`page.tsx`:** redirect to `/compliance/[id]/checklist`

---

### Task #29 · P3-4 — Phase 3 verification
**Status:** `pending` · **Blocked by:** #26, #27, #28

```bash
npm run format && npx eslint && npx tsc --noEmit && npm run test && npm run build
```

**E2E checks:**
1. Remediation tracker: set owner + target date + status (Open→In Progress→Closed) on 3 items via PATCH → DB updated → dashboard % reflects change
2. Dashboard charts: no JS console errors, charts render with data
3. All 4 tabs navigate without 404 or auth error
4. `recharts` import: no build errors, no Tailwind CSS conflicts
5. Mobile (390px): tabs scroll, no layout breaks

---

## Phase 4 — Hardening

---

### Task #30 · P4-1 — Admin: Control Library CRUD at `/admin/controls`
**Status:** `pending` · **Blocked by:** #29
**Files:** `src/app/[locale]/admin/controls/page.tsx`, `src/app/[locale]/admin/controls/[id]/page.tsx`

**List view (`requireRole(SUPER_ADMIN)`):**
- Paginated table: Code, Category, Title, DPDP Section, Risk Weight, Department, Edit / Delete actions
- Filters: category dropdown, department dropdown, search input (title / code)

**Edit view:**
- Form for all `Control` fields including `applicabilityRules` JSON (textarea + Zod validation)
- Used by Super Admin when DPDP Rules are notified/updated

**API:** add `"control"` entity to the existing generic admin content CRUD route (`/api/admin/content/[entity]/route.ts`) with a per-field whitelist.

**Navbar:** add "Control Library" link in the admin section.

---

### Task #31 · P4-2 — Audit logs for all compliance actions
**Status:** `pending` · **Blocked by:** #29
**Files:** all compliance API routes (extend with `writeAudit` calls)

**Audit events to add:**

| Event key | Trigger | Target |
|---|---|---|
| `compliance.profile.create` | POST /profile | profileId |
| `compliance.profile.update` | POST /profile (upsert) | profileId |
| `compliance.assessment.create` | POST /assessment | assessmentId |
| `compliance.assessment.generate` | POST /[id]/generate | assessmentId + `{ mode }` in meta |
| `compliance.item.update` | PATCH /item (status change) | itemId + `{ from, to }` in meta |
| `compliance.remediation.update` | PATCH /item (remediationStatus change) | itemId + `{ from, to }` |
| `compliance.report.generate` | GET /report.pdf or .xlsx | assessmentId + `{ format }` |
| `compliance.control.create/update/delete` | Admin CRUD | controlId |

Verify events appear in `AuditLog` table. Ensure all compliance pages have `export const dynamic = "force-dynamic"`.

---

### Task #32 · P4-3 — DPDP-on-itself: account export + cascade delete
**Status:** `pending` · **Blocked by:** #29
**Files:** `src/app/api/account/export/route.ts`, `src/app/api/account/delete/route.ts`, `src/app/api/compliance/profile/route.ts` (add DELETE), `src/app/[locale]/account/page.tsx`

**Account export:** include `CompanyProfile` + `Assessment` (with `AssessmentItem[]`) in the JSON export — this is personal/organisational data we hold.

**Cascade delete:** verify `prisma/schema.prisma` has `onDelete: Cascade` on all compliance relations:
`CompanyProfile → Assessment → AssessmentScope → AssessmentItem → RiskFinding`

**"Delete my compliance data"** section on the `/account` page:
- `DELETE /api/compliance/profile` route — removes `CompanyProfile` (cascades all assessments)
- Separate from full account delete — user can erase compliance data while keeping their account

This makes the compliance tool itself DPDP-compliant (the tool practises what it teaches).

---

### Task #33 · P4-4 — Final verification: full CI gate + 12-step e2e
**Status:** `pending` · **Blocked by:** #30, #31, #32

```bash
npm run ci  # format + eslint + tsc + vitest + build — all must pass, zero warnings
```

**12-step E2E (authenticated as test@test.com):**

| Step | Action | Expected |
|---|---|---|
| 1 | `/compliance/new` — complete 3-step wizard | Assessment created, redirect to checklist |
| 2 | `/compliance/[id]/checklist` — mark 10 items across 4 categories | Scores update, category bars reflect changes |
| 3 | `/admin/controls` — edit one control title (Super Admin) | Title updated on checklist view |
| 4 | `/api/compliance/[id]/generate` (with `OPENAI_API_KEY`) | `mode=hybrid`, guidance/gapQuestions appear on items |
| 5 | `/api/compliance/[id]/generate` (key renamed/absent) | `mode=rule`, no errors, assessment unchanged |
| 6 | `/compliance/[id]/risk` | Risk register populated, AI mitigation text shown |
| 7 | `/compliance/[id]/remediation` — set owner + date + status on 3 items | DB updated, dashboard progress % changes |
| 8 | `GET /api/compliance/[id]/report.pdf` | Valid PDF, contains company name, scores, roadmap |
| 9 | `GET /api/compliance/[id]/report.xlsx` | Valid xlsx, 4 sheets, AI guidance column present |
| 10 | `GET /api/account/export` | Response JSON includes `companyProfiles` + `assessments` |
| 11 | `DELETE /api/compliance/profile` | CompanyProfile + all assessments deleted (cascade verified in DB) |
| 12 | `/compliance` dashboard | Score, category bars, 3 charts render without JS errors |

**Update `COMPLIANCE-PLATFORM-WORKFLOW.md` status to `BUILT` when complete.**

---

## Files created (net new)

```
prisma/schema.prisma                     ← new models + enums appended
prisma/seed.ts                           ← seedControls() + seedCatalogs() added

src/lib/xlsx.ts                          ← restored dependency-free xlsx writer
src/lib/compliance/
  rules.ts                               ← rule engine (pure function)
  rules.test.ts                          ← 100% branch coverage
  score.ts                               ← scoring helpers
  score.test.ts
  risk.ts                                ← risk rating logic + RiskFinding creation
  risk.test.ts
  ai.ts                                  ← OpenAI enrichment layer (provider-agnostic)
  report-pdf.ts                          ← PDF builder (pdf-lib)
  report-xlsx.ts                         ← Excel builder (xlsx writer)

src/app/api/compliance/
  profile/route.ts
  assessment/route.ts
  item/route.ts
  [id]/generate/route.ts
  [id]/report.pdf/route.ts
  [id]/report.xlsx/route.ts

src/app/api/admin/controls/
  (extend existing /api/admin/content/[entity]/route.ts)

src/app/[locale]/compliance/
  page.tsx                               ← dashboard
  new/page.tsx                           ← profiling wizard shell
  [id]/layout.tsx                        ← assessment shell + tab nav
  [id]/page.tsx                          ← redirect to /checklist
  [id]/checklist/page.tsx
  [id]/risk/page.tsx
  [id]/remediation/page.tsx
  [id]/reports/page.tsx

src/app/[locale]/admin/controls/
  page.tsx                               ← control library list
  [id]/page.tsx                          ← edit form

src/components/compliance/
  ProfilingWizard.tsx                    ← 3-step form (client)
  ChecklistView.tsx                      ← control list + status entry (client)
  ScoreCard.tsx                          ← category score display
  RiskRegister.tsx                       ← risk register table
  RemediationTracker.tsx                 ← remediation table (client)
  ComplianceDashboard.tsx                ← dashboard + charts (client)
```

**Existing files touched:**
- `prisma/schema.prisma` — models + enums appended
- `prisma/seed.ts` — `seedControls()` + `seedCatalogs()` added
- `src/components/Navbar.tsx` — "Compliance" link added
- `messages/en.json` — `Nav.compliance: "Compliance"`
- `messages/hi.json` — `Nav.compliance: "अनुपालन"`
- `src/app/api/account/export/route.ts` — include compliance data
- `src/app/[locale]/account/page.tsx` — delete compliance data section
- `src/app/api/admin/content/[entity]/route.ts` — add "control" entity

---

## New dependency

| Package | Why | Phase |
|---|---|---|
| `recharts` | Dashboard charts (heatmap, donut, bar) | P3-2 |

No other new npm dependencies. PDF (`pdf-lib`), Excel (custom writer), auth (NextAuth), AI (fetch to OpenAI) all use existing packages.

---

## Scoring reference

| Control Status | Score |
|---|---|
| Implemented | 100 |
| Partially Implemented | 50 |
| Not Implemented | 0 |
| N/A | Excluded from denominator |

**Category score** = `sum(item scores) / sum(max possible) × 100`
**Overall score** = weighted average across categories (weight = count of applicable non-NA controls)

**Risk thresholds** (dashboard badge colours):
- `< 40%` → Red (High Risk)
- `40–70%` → Amber (Medium Risk)
- `> 70%` → Green (Low Risk / Compliant)

---

## Ready to start

**Task #8 (Prisma schema) is unblocked.** Say "go" or "go, start Phase 0" to begin.
