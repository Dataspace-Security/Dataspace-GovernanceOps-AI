# Sprint Backlog — Dataspace GovernanceOps AI

> Derived from the frozen workflow + PRD + schema + API spec. Sprints map 1:1 to
> phases (larger phases note a 1.5-sprint span). Points are relative (Fibonacci).
> **MVP = Sprints 0–4** (sellable self-service DPDP SaaS). Each sprint ends green
> (format · lint · typecheck · test · build) and demoable.
> Supersedes the legacy v1 task list (#8–33).

**Definition of Done (every story):** code + types + tests where logic exists +
tenant-scoped + audited (if mutating) + responsive + passes CI + demoable.

---

## Sprint 0 — Rebrand & Unified Shell  *(Phase 0, ~1.5d)* — ✅ DONE (2026-06-07)
**Goal:** the app is "Dataspace GovernanceOps AI" with the 5-module nav; Academy re-homed; unified dashboard skeleton.

| ID | Story | Pts | Acceptance |
|---|---|---|---|
| ✅ S0-1 | Rebrand name/landing/nav/footer | 3 | All "DPDP Academy" → GovernanceOps AI (brand, i18n en/hi, page metadata); landing leads with GRC + framework chips (DPDP·ISO 27701·RBI·SEBI·Accessibility) |
| ✅ S0-2 | Re-home Academy `/learn/*` → `/academy/*` + redirects | 3 | Dir moved + all internal links updated; `/:locale/learn(/:path*)` → `/academy` permanent (308) redirects in `next.config.ts` — verified live |
| ✅ S0-3 | Add Compliance/Governance/AI/Reports/Billing nav items (gated stubs) | 2 | Nav role-gated (Billing+Admin to ADMIN+); stub pages auth-gated, bilingual placeholders |
| ✅ S0-4 | Unified `/dashboard` skeleton (readiness + training panes) | 3 | Two-pane layout; readiness empty-state → `/compliance`; training pane reuses Academy progress |
**Demo:** branded app, new nav, Academy still works under `/academy`. **CI green** (format·lint·typecheck·31 tests·build).

---

## Sprint 1 — Universal Control Library + Schema + Seed  *(Phase 1a, ~2.5d)* — ✅ DONE (2026-06-07)
**Goal:** the data foundation + DPDP seeded via crosswalk.

| ID | Story | Pts | Acceptance |
|---|---|---|---|
| ✅ S1-1 | Prisma: all GovernanceOps models + enums (per DATABASE-SCHEMA.md) | 5 | All 30+ models + 20 enums merged + back-relations on Org/User; `db push` + `generate` clean; typecheck green |
| ✅ S1-2 | Seed `Framework(dpdp)` + `UniversalControl`s + `ControlQuestion`s | 8 | **No xlsx in repo** → authored library grounded in DPDP 2023 sections: **exactly 250 questions under 28 controls**; query verifies counts |
| ✅ S1-3 | Seed DPDP `FrameworkMapping`s + `ControlDependency`s | 5 | 28 DPDP mappings (ref + penalty exposure) + 25 dependencies; crosswalk verified by query |
| ✅ S1-4 | Seed `Plan` rows + catalogs (departments/data/activities/third-parties) | 3 | 5 plans + 4 catalogs (10 items each) seeded |
**Demo:** DB query shows the crosswalk (control → DPDP mapping) + seeded controls. **CI green + build**; seed is idempotent.

> **Notes for next sprints:**
> - The 250-question xlsx didn't exist in the repo; the control library was **authored** in `prisma/seed-data/controls-*.ts` (28 controls, 250 questions), each grounded in a real DPDP 2023 section with a `dpdpReference`, `penaltyExposure`, `riskWeight`, `applicabilityRules` (rule-engine predicate) and `dependsOn`. Replace/augment with the official xlsx later if one arrives.
> - Added a small additive **`Catalog`** model (not in the frozen schema doc) to make the 4 scoping catalogs queryable.
> - `applicabilityRules` shape (`{always:true}` / `{when:{flag:true}}`) is what the **Sprint 2** rule engine should evaluate against the company profile.

---

## Sprint 2 — Assessment Engine + Checklist + Evidence + Estimator + Action Plan  *(Phase 1b, ~3d)*
**Goal:** end-to-end rule-based assessment with evidence — **no AI**.

| ID | Story | Pts | Acceptance |
|---|---|---|---|
| ✅ S2-1 | `lib/assessment/` classification + rule engine (pure, unit-tested) | 8 | `src/lib/assessment/*` — classify·rules·score·dependency·estimator·actionPlan; **26 branch-covering tests**; zero AI/DB imports |
| ✅ S2-2 | Profiling wizard (`/compliance/new` form) + `POST profile`/`assessment` | 5 | 3-step wizard; APIs create assessment + 250 items (verified live: SDF profile → 28 controls, minimal → 23) |
| ✅ S2-3 | Classification view + AI-interview toggle stub | 2 | role + rationale shown; "AI Interview / Use form" toggle (AI stubbed → Sprint 5) |
| ✅ S2-4 | Checklist UI + `PATCH item` + scoring (`lib/assessment/score`) | 8 | category-grouped checklist; PATCH recomputes per-framework + overall + maturity, persisted |
| ✅ S2-5 | **Evidence per question** (upload/link/status) + endpoints | 5 | link + **file upload (bytes persisted via `lib/compliance/storage.ts`, served by an authenticated tenant-scoped download route; 10 MB + type gated)**; pending→uploaded→verified/rejected; delete removes bytes |
| ✅ S2-6 | **Control dependency flagging** (block dependents) | 3 | unmet prereq (<50%) → dependents ⛔ blocked; verified: implementing GOV-01 unblocks CON-01 |
| ✅ S2-7 | **Readiness Estimator** (score→effort/timeline/budget) | 3 | deterministic effort/days/budget on assessment header + dashboard readiness pane |
| ✅ S2-8 | **Management Action Plan** (rule-based) + accept→tasks | 5 | prioritised table (priority/activity/owner/due, blocked flags); accept → RemediationTasks |
**Demo:** create assessment → mark items + evidence → score + estimator + action plan. **CI green** (format·lint·typecheck·**57 tests**·build); full flow verified live as `test@test.com`.

> **Notes for next sprints:**
> - Tenancy: `requireOrg()` auto-provisions a personal org for users without one (Sprint 4 adds plan/role gating + the OA/CON/M roles).
> - Added 6 rule-engine boolean flags to `CompanyProfile` (`usesProcessors`, `crossBorder`, `doesMarketing`, `processesChildren`, `processesEmployees`, `likelySDF`) — the wizard captures them; the engine reads them via `profileToFlags`.
> - Evidence file storage is wired with a **local-filesystem backend** (default, no creds) behind an abstraction in `src/lib/compliance/storage.ts`; swap in S3/R2 there for production (env vars scaffolded in `.env.example`). Files stream through an authenticated route, not a public bucket.
> - The assessment detail UI (`AssessmentView`) is prop-driven + `router.refresh()` after each mutation, so scores/blocking/action-plan always reflect the server recompute (`recomputeAssessment`).
> - **Dev-server gotcha:** after `prisma generate`/`db push`, **restart the dev server** — a running Next process holds the old Prisma client in memory (hit this during S2 verification).

---

## Sprint 3 — Reports + Dashboards  *(Phase 1c, ~2d)*
**Goal:** audit-ready outputs + exec/audit dashboards.

| ID | Story | Pts | Acceptance |
|---|---|---|---|
| ✅ S3-1 | Restore xlsx writer + Excel report (multi-sheet) | 5 | **zero-dep xlsx writer** (`src/lib/xlsx.ts`, ZIP via Node zlib) + `report.xlsx` route: Summary·Checklist·Risk&Gaps·Remediation·RoPA sheets; valid .xlsx verified (21.8 KB, opens) |
| ✅ S3-2 | PDF report (Executive + Detailed + Management) | 5 | `report.pdf?kind=` via pdf-lib (cursor/page-break helper); scores, gaps, evidence refs, action plan, disclaimer; WinAnsi-sanitised (₹/dashes) — all 3 kinds valid `%PDF` |
| ✅ S3-3 | Executive Dashboard (readiness, top risks, estimator, by-framework) | 5 | `/reports/[id]` CXO view from real data — verified live (53% · L3 · top risks · remediation) |
| ✅ S3-4 | Audit Dashboard (control-by-control, evidence, register) | 3 | `/reports/[id]/audit` — category-grouped register (code·ref·status·score·evidence); `/reports` hub with exports |
| ✅ S3-5 | **Sprint 0–3 verification** (CI + e2e as test@test.com) | 3 | CI green (format·lint·typecheck·**57 tests**·build 91 routes); e2e verified live — assessment → PDF×3 + Excel download + both dashboards render |
**Demo:** download PDF + Excel; both dashboards. **← MVP-rule-based shippable.**

> **Notes for next sprints:**
> - **xlsx writer is custom** (`src/lib/xlsx.ts`) — inline-string cells, no styling. Fine for tabular reports; swap to `exceljs` if rich formatting/charts are needed later.
> - **PDF text must be WinAnsi-safe** — `report.pdf` has a `clean()` that maps ₹→"Rs", en/em-dash→"-", strips non-Latin1 (StandardFonts can't encode them, and `widthOfTextAtSize` throws too). Embed a Unicode font (fontkit) if ₹/Devanagari rendering is required.
> - **Top risks / RoPA** in reports are derived from gaps / left header-only respectively — real `RiskFinding` + `RopaEntry` data lands in Sprint 6.
> - Reports + dashboards live under `/reports`; the report model (`src/lib/compliance/report.ts`) is the single aggregation source for xlsx, pdf, and both dashboards.

---

## Sprint 4 — SaaS Billing & Plan Gating  *(Phase 2, ~2.5d)* — ✅ DONE (2026-06-07)
**Goal:** subscriptions + feature gates; Academy free.

| ID | Story | Pts | Acceptance |
|---|---|---|---|
| ✅ S4-1 | `Plan`/`Subscription` + `hasPlanFeature`/`hasAcademyAccess` | 5 | `src/lib/billing.ts` — `getOrgPlan` (free fallback), `hasPlanFeature`, `canCreateAssessment` (free=1, enforced 503 in assessment route), `hasAcademyAccess`=always |
| ✅ S4-2 | Razorpay Subscriptions + webhook (idempotent) | 8 | `/api/billing/subscribe`·`change`·`webhook`·`plan`·`invoices`; dev-activation when no Razorpay keys; webhook signature-verified + idempotent — verified free→pro→starter live |
| ✅ S4-3 | `/billing` portal (plan, upgrade/downgrade, seats, invoices) | 5 | admin portal: current plan + features + seats + monthly/annual toggle + tier grid + invoices — verified live |
| ✅ S4-4 | `/pricing` SaaS tiers (monthly/annual) + Academy free migration | 3 | 5 tiers from DB plans; Academy courses migrated to free (price 0 / isFree) in seed + DB |
| ✅ S4-5 | Feature-gate upsell UX (`503 → upgrade`) | 2 | `FeatureUpsell` on locked `/governance` + `/ai`; wizard surfaces 503 → `/billing` — verified (governance locked on Starter, unlocked on Professional) |
**Demo:** Free vs paid org; gated AI/governance; subscribe flow. **← MVP self-service SaaS.** CI green (57 tests) + build (97 routes).

> **Notes for next sprints:**
> - **Billing gating is by `ADMIN` role** (org admin). The dedicated `ORG_ADMIN`/`CONSULTANT`/`MEMBER` roles in the PRD aren't in the `Role` enum yet — current mapping: `ADMIN`=org admin. Add the richer roles when the Consultant workspace (Sprint 9) needs them.
> - **Razorpay Subscriptions is dev-activated** (no keys/host plan ids here): `subscribe` writes an active `Subscription` immediately. To go live, create Razorpay plan ids, call `subscriptions.create`, return `shortUrl`, and let the **webhook** flip status (already wired + signature-verified + idempotent).
> - Plan features live in `Plan.features` JSON (seeded Sprint 1); `FEATURE_MIN_PLAN` in billing.ts maps each gated feature → its lowest plan for upsell CTAs.
> - **Env note:** the local Postgres (Colima container `dpdp-postgres`, port 5433) stopped mid-sprint; restart via `colima start && docker start dpdp-postgres`. Data persists in the volume.

---

## Sprint 5 — AI Copilot (separate engine)  *(Phase 3, ~3d)* — ✅ DONE (2026-06-07)
**Goal:** AI layer, additive, rule-only fallback.

| ID | Story | Pts | Acceptance |
|---|---|---|---|
| ✅ S5-1 | `lib/ai/` adapter (OpenAI, schema-validated, 60s, null-fallback) | 5 | `src/lib/ai/*` — dependency-free OpenAI REST adapter; zod-validated; **never throws** (no key/timeout/bad JSON → null); **hard-separation test** (rule engine has 0 AI imports). Live key verified. |
| ✅ S5-2 | **AI Compliance Interview** (`/api/ai/interview` + chat UI) | 8 | adaptive Q&A → builds profile/scope → on `done` creates assessment; chat in wizard, gated `feature:ai`. Verified live: inferred B2B/RBI/SEBI/crossBorder/processors from free text. |
| ✅ S5-3 | `generate` enrichment (guidance, recommendation, priority/effort/timeline/owner) | 8 | hybrid mode grounded in DB sections only (anti-hallucination: codes/penalties from DB); rate-limited 4/min; rule fallback. Verified live: **139 items enriched, mode:hybrid**. |
| ✅ S5-4 | AI-refined Action Plan + remediation roadmap | 3 | 90-day phased roadmap on `Assessment.roadmap`; surfaced in assessment view + report when AI on. |
| ✅ S5-5 | AI-enhanced PDF/Excel + verification (with & without key) | 3 | reports add AI summary + roadmap + Recommendations sheet; valid with & without AI (rule fallback clean, no hallucinated sections). |
**Demo:** AI interview → auto-built assessment; toggle key off → rule-based still works. CI green (64 tests) + build.

> **Notes for next sprints:**
> - **Provider-agnostic via REST `fetch`** (no `openai` SDK). `OPENAI_API_KEY` + `OPENAI_MODEL` (gpt-4o-mini) in `.env`; lights up automatically, rule-only without it.
> - **LLM output is normalised before validation** (`schemas.ts`): enum synonyms (medium→med), `z.coerce` for ints, `.catch()` defaults — so minor format drift doesn't drop a result to null. Keep this when adding AI schemas.
> - `generate` caps enrichment to the top **14** gaps (token budget, max_tokens 4000). Raise/batch if enriching all 28.
> - Minor known nit: AI roadmap phase numbers can all render "Phase 1" when the model returns non-numeric phase labels (coerced default). Tighten the prompt or post-number phases sequentially if it matters.
> - AI demo data: `admin@acme.test` org is on **Professional** with an AI-enhanced assessment ("Zenith NBFC (AI demo)").

---

## Sprint 6 — Privacy Governance + System Inventory + Heat Map  *(Phase 4, ~5d → ~1.5 sprints)* — ✅ DONE (2026-06-07)
**Goal:** the governance depth. All gated `feature:governance` (Professional+).

| ID | Story | Pts | Acceptance |
|---|---|---|---|
| ✅ S6-1 | RoPA generator + Excel/PDF | 5 | per-assessment RoPA: generate-from-scope + editable CRUD; real rows flow into the Excel/PDF reports |
| ✅ S6-2 | Data Flow Mapping (sources/storage) + diagram | 5 | sources/storage CRUD + sources→storage flow diagram |
| ✅ S6-3 | Vendor Privacy Assessment → risk register | 5 | org-scoped CRUD; risk auto-rated (PII/DPA/security/offshore) — verified MED/HIGH live |
| ✅ S6-4 | **Asset & System Inventory** (CRUD) | 3 | org-scoped system/owner/data/criticality/hosting |
| ✅ S6-5 | Domain assessments (consent/rights/breach) + scores | 5 | 3 questionnaires (No/Partial/Yes) → per-domain maturity %, fed into the model |
| ✅ S6-6 | Privacy Maturity Model (L1–5, current/target/effort) | 5 | current/target levels + effort + per-dimension bars + **SVG radar** |
| ✅ S6-7 | Dashboard charts + **Risk Heat Map** | 5 | 3×3 likelihood×impact grid (green/amber/red), drillable to controls — verified live |
**Demo:** RoPA + data flow + vendor + systems + maturity + heat map. CI green (**77 tests**) + build.

> **Notes for next sprints:**
> - **Charts are dependency-free SVG/CSS** (heat map grid + maturity radar) rather than `recharts` — keeps the bundle lean and matches `ReadinessRing`. Swap to recharts only if richer interactivity is needed.
> - Pure governance logic (`src/lib/governance.ts`, 13 tests): `vendorRisk`, `computeMaturity`, `domainScore`, `buildHeatMap`/`riskZone`.
> - Org-scoped Vendors/Systems live at **`/governance`**; per-assessment RoPA/data-flow/domains/maturity/heat-map at **`/compliance/[id]/governance`** (tabs). All behind `requireGovernance()`.
> - Risk findings for the heat map are **derived from open controls** (impact=riskWeight, likelihood=status) — they aren't persisted `RiskFinding` rows yet; persist + benchmark in later sprints if needed.

---

## Sprint 7 — Cross-Module Integration  *(Phase 5, ~1.5d)* — ✅ DONE (2026-06-07)
**Goal:** the assess→train loop synergy.

| ID | Story | Pts | Acceptance |
|---|---|---|---|
| ✅ S7-1 | `ControlLessonMap` + gap→lesson deep links | 3 | 28 control→module maps seeded; checklist controls + dashboard "next actions" show "Learn how to fix" → the relevant Academy module |
| ✅ S7-2 | Training→maturity contribution + unified dashboard "next actions" | 3 | org-wide course progress is a "Training & awareness" maturity dimension; dashboard shows next actions (top gaps + fix-it lessons) |
| ✅ S7-3 | Assign & track (assessments + courses) + org readiness cert | 3 | `POST /api/assignments` (admin→member, same-org); "Assigned to you" on dashboard; org **DPDP Readiness Certificate** PDF |
**Demo:** gap links to lesson; training raises maturity. CI green (77 tests) + build; verified live.

> **Notes for next sprints:**
> - `ControlLessonMap.lessonId` stores the **module's first lesson**; the deep-link resolves lesson→module (`getControlLessonModules`) and links to `/academy/[moduleId]`.
> - **Seed idempotency fix:** `seedGovernanceOps` now **skips** recreating `ControlQuestion`s when they already exist (deleting them is blocked once `AssessmentItem`s reference them). Re-seeding is safe with live assessments.
> - Assignment **creation UI** is API-only for now (verified via API); the rich assign-from-a-user-list UI lands with the Consultant Workspace (Sprint 9).
> - Readiness certificate uses the **latest** assessment for the org.

---

## Sprint 8 — Policy Gen + Enterprise + Approvals + Benchmarking  *(Phase 6, ~4.5d → ~1.5 sprints)* — ✅ DONE (2026-06-07)
**Goal:** enterprise & premium.

| ID | Story | Pts | Acceptance |
|---|---|---|---|
| ✅ S8-1 | AI Policy Generator (5 types) + DOCX/PDF export | 5 | grounded AI (rule-template fallback) → editable `GeneratedPolicy`; **dependency-free DOCX writer** + PDF; verified live (hybrid) |
| ✅ S8-2 | **Workflow & Approval Engine** (maker-checker) + `/approvals` | 8 | default chains per kind; open→decide advances steps; **final approval locks**; audited. Verified: 2-step chain → approved/locked |
| ✅ S8-3 | DPO Copilot (grounded chat) | 5 | `/ai` copilot tab answers in org context (gaps/role/readiness); gated `dpoCopilot`; verified live (hybrid) |
| ✅ S8-4 | Continuous Monitoring (drift reminders) | 3 | next-review-due date (createdAt + 90d) surfaced on the executive dashboard |
| ✅ S8-5 | **Benchmarking Dashboard** (anonymised, k-anon) | 5 | seeded industry snapshots; you-vs-industry-vs-top10% on exec dashboard; **k-anon ≥ 5**, no per-org data exposed |
| ✅ S8-6 | Advanced Evidence Repository | 3 | org-wide evidence library in the governance hub (control + status) |
**Demo:** policy gen; approval chain; benchmark; copilot. CI green (77 tests) + build; headline features verified live.

> **Notes for next sprints:**
> - `/ai` is now the AI workspace: **Policy generator** + **DPO copilot** tabs (both gated; copilot needs Enterprise).
> - **DOCX/XLSX share one zip encoder** (`zip()` exported from `src/lib/xlsx.ts`, used by `src/lib/docx.ts`).
> - Approval **approverRole** labels are display-only; any org `ADMIN` is the checker (rich role→approver routing waits for the Consultant roles in Sprint 9). Default chains in `src/lib/compliance/approvals.ts`.
> - Benchmarks are **pre-aggregated snapshots** (seeded) — privacy-by-design (no live cross-tenant queries). Recompute periodically from real data when there are enough orgs.
> - Evidence repository is read-only/list (no versioning yet); bulk-upload + versioning is a later enhancement.

---

## Sprint 9 — Consultant Workspace  *(Phase 7, ~3.5d)* — ✅ DONE (2026-06-07)
**Goal:** the managed-compliance revenue engine.

| ID | Story | Pts | Acceptance |
|---|---|---|---|
| ✅ S9-1 | `ClientEngagement` + consultant dashboard (many clients) | 5 | `/consultant` cockpit lists clients w/ readiness + gaps; onboard client (creates Org + engagement); verified live (3 clients) |
| ✅ S9-2 | Full delivery flow (create client→assess→gap→assign→track closure) | 8 | `/consultant/[clientOrgId]`: run assessment → readiness/gaps/estimator/top-risks/remediation, engagement-scoped; verified (ran Orbit → 0%/139 gaps) |
| ✅ S9-3 | White-label reports + assign training | 5 | consultant-branded PDF ("Prepared by …") per client (engagement-checked); verified valid PDF |
| ✅ S9-4 | Consultant RBAC + tenant isolation tests | 3 | new **CONSULTANT** role; `canAccessClient` (5 unit tests); **foreign-org access → 403** verified live |
**Demo:** consultant runs a client assessment, assigns remediation, tracks closure. CI green (82 tests) + build.

> **Notes for next sprints:**
> - **`Role` enum gained `CONSULTANT`** (ranked between LEARNER and ADMIN). roleRank updated. Pure RBAC in `src/lib/consultant-rbac.ts` (no auth imports → unit-testable); DB helpers in `src/lib/consultant.ts`.
> - Consultants act on **client orgs via `ClientEngagement`** (not their own org); every consultant route runs `canAccessClient` (Super Admin bypasses). This is the tenant-isolation boundary.
> - Demo: **`consultant@dataspace.test`** (role CONSULTANT) with 3 client engagements (Orbit/Zenith/Pinnacle). Seed password is generated per run — see `prisma/.secrets/demo-password.txt` (SEC-01).
> - "Assign training" reuses `POST /api/assignments`; client orgs need members for it to target — bulk-seat provisioning of client users is a later enhancement.
> - White-label report reuses `buildReportModel(assessmentId, clientOrgId)` (works because the assessment's `orgId` *is* the client org, gated by the engagement check).

---

## Sprint 10 — 2nd Framework + Hardening + Launch  *(Phases 8–9, ~3.5d)* — ✅ DONE (2026-06-07)
**Goal:** prove the crosswalk + ship.

| ID | Story | Pts | Acceptance | Status |
|---|---|---|---|---|
| S10-1 | Seed **ISO 27701** `FrameworkMapping`s onto existing controls (+ new where needed) | 8 | one answer set scores DPDP **and** ISO | ✅ 26/28 controls mapped |
| S10-2 | Cross-framework gap view | 3 | "72% DPDP / 64% ISO" | ✅ "By framework" everywhere |
| S10-3 | Admin: framework/control/plan CRUD | 5 | Super Admin manages library | ✅ `/admin/library` |
| S10-4 | Audit logs everywhere + DPDP-on-itself (export/delete) | 3 | all mutations audited | ✅ |
| S10-5 | Full CI + e2e + SEO + a11y + launch review | 5 | green; WCAG AA | ✅ CI 83 tests + build |
**Demo:** add ISO module via mappings; full platform e2e.

> **Done — built & verified (2026-06-07):**
> - **S10-1 Crosswalk (the headline).** ISO 27701 is *data, not code* — new `prisma/seed-data/iso27701.ts` maps **26 of 28** universal controls to ISO/IEC 27701:2019 clauses; `seedIso27701()` (in `seed-governanceops.ts`, wired into `seed.ts`) upserts the framework + mappings and **prunes** stale ones. The two DPDP-specific controls — **UC-RGT-03 (Right to Nominate, s.14)** and **UC-GOV-05 (Significant Data Fiduciary, s.10)** — are *intentionally excluded* (no ISO equivalent), which is what makes the two scores genuinely diverge. No engine changes needed: `scoreAssessment().perFramework` already computes per-framework weighted averages from the shared answers. **Live-proven: one answer set → DPDP 93% / ISO 27701 100%.**
> - **S10-2 Multi-framework wizard + view.** `NewAssessmentWizard` step 3 adds a **"Frameworks in scope"** selector — DPDP always-on, extra frameworks (ISO) selectable, gated behind `feature:governance` (Pro+) with a "Pro" lock for Free. Per-framework scores already render in the **"By framework"** card across the assessment view, exec dashboard, xlsx and pdf reports.
> - **S10-3 Control-library admin.** `/admin/library` (Super-Admin-only) manages **frameworks** (active toggle + plan tier), **controls** (title + riskWeight, with crosswalk badges) and **plans** (₹/mo + seats). All edits go through `PATCH /api/admin/library` (zod discriminated-union, SUPER_ADMIN-gated, **audited** as `admin.library.*`). Verified: riskWeight 2→5→2 round-trip + audit rows.
> - **S10-4 DPDP-on-itself.** `/api/account/export` now also returns `consentRecords`, `taskAssignments` and the user's own **activityLog** (audit entries where they're the actor), and the access request is itself audited (`account.data.export`); erasure (`/api/account/delete`) already audited. Verified live (9 activity entries incl. `admin.library.control`).
> - **S10-5 Launch hardening.** Added `src/app/robots.ts` (disallows authed surfaces, points at sitemap) + `src/app/sitemap.ts` (8 public marketing URLs); enriched root metadata with `metadataBase` + OpenGraph/Twitter; `NEXT_PUBLIC_APP_URL` added to `.env.example`. CI green (prettier · eslint · tsc · **83 vitest**, +2 crosswalk tests), production build compiles all routes (`/robots.txt`, `/sitemap.xml` prerendered).
>
> **Carry-forward / notes for future sprints:**
> - The crosswalk is now the proven extension point: a **3rd framework** (ISO 27001, RBI CSF, SEBI) is a new `seed-data/<fw>.ts` reference table + a `seedFramework()` call — **zero engine changes**.
> - Admin library editing covers the high-value fields (framework active/tier, control title/riskWeight, plan price/seats). Full control **create/delete** + per-framework **mapping editing** UI is deferred (mappings still seeded from data); `FrameworkMapping.weight` is stored but scoring weights by `control.riskWeight`, so per-framework weighting would be a future scoring enhancement.
> - Sprint 11 (Regulatory Watch) remains the next premium feature: `RegulatoryUpdate` feed → impacted-control alerts.

---

## Sprint 11 — Regulatory Watch  *(Phase 10, ~2.5d, premium)* — ✅ DONE (2026-06-07)
`RegulatoryUpdate` feed → impacted controls → "N controls impacted" alerts + re-assessment prompts.

| ID | Story | Pts | Acceptance | Status |
|---|---|---|---|---|
| S11-1 | Seed regulatory-update feed tagged to impacted controls | 3 | feed → impacted controls | ✅ 5 updates seeded |
| S11-2 | `lib/regwatch` pure impact logic + tests | 3 | per-org impact computed | ✅ +6 tests |
| S11-3 | `/governance/regulatory` feed page (Enterprise-gated) | 5 | "N controls impacted" + re-assess | ✅ |
| S11-4 | Dashboard alert + governance hub link | 2 | alert surfaces impact | ✅ |
| S11-5 | Admin: publish updates + tag controls (audited) | 3 | Super Admin manages feed | ✅ `/admin/regwatch` |
| S11-6 | Verify (CI + live) | 2 | green + demoable | ✅ CI 89 tests + build |
**Demo:** publish an update impacting controls → customer dashboard shows "N impacted" → re-assess.

> **Done — built & verified (2026-06-07):**
> - **S11-1 Feed.** `prisma/seed-data/reg-updates.ts` (5 sample updates across DPDP/CERT-In/RBI/ISO) tagged to impacted controls by code; `seedRegUpdates()` upserts (matched by framework+title) and re-links impacted controls each run. Wired into `seed.ts`.
> - **S11-2 Pure engine.** `src/lib/regwatch.ts` — `summarizeImpact(updates, inScopeFrameworkKeys, orgControlIds, lastAssessedAt)` → `{relevantUpdates, impactedControlCount, byFramework, newSinceLastAssessment}` + `needsReassessment()`. Pure & reentrant; **6 vitest cases** (`regwatch.test.ts`). DB layer `src/lib/compliance/regwatch.ts` (`getRegWatchForOrg`, `getRegWatchAlert`) maps Prisma rows + tallies only the org's *assessed* controls (real exposure).
> - **S11-3 Feed page.** `/governance/regulatory`, gated `feature:monitoring` (Enterprise) with upsell fallback. Impact banner ("N of your controls impacted", per-framework badges, Re-assess CTA when something post-dates the last assessment) + per-update cards (source/framework/status badges, summary, impacted-control chips — in-scope ones highlighted). **Live: acme shows 11 impacted / 4 updates.**
> - **S11-4 Surfacing.** Dashboard alert card (only when impacted > 0; warning tint when re-assess due) linking to the feed; "Regulatory Watch" button on the governance hub. Both gated to `monitoring`.
> - **S11-5 Admin.** `/admin/regwatch` (Super-Admin-only) — publish an update (framework/source/date/title/summary + tap-to-tag impacted controls) and change triage status. `POST`/`PATCH /api/admin/regwatch`, zod-validated, SUPER_ADMIN-gated, **audited** (`admin.regwatch.create` / `.status`). Nav item added.
> - **S11-6 Verify.** CI green (prettier · eslint · tsc · **89 vitest**), production build compiles `/governance/regulatory`, `/admin/regwatch`, `/api/admin/regwatch`. **Live-proven re-assess trigger:** a future-dated test update bumped acme to 13 impacted / 1 new (then cleaned up); both admin mutations produced audit rows.
>
> **Carry-forward / notes:**
> - Impact is computed against the org's *latest assessment `createdAt`* (Assessment has no `updatedAt`); re-assessing creates a new assessment, which advances the cutoff and clears "new since" naturally.
> - Triage `status` lives on `RegulatoryUpdate` (global, admin-managed). Per-org acknowledgement/snooze would need a small join table — deferred. A real ingestion pipeline (RSS/scrape → AI tagging of impacted controls) is the natural productionisation of the hand-seeded feed.

---

## Sprint 12 — Per-Org Regulatory Update Acknowledgement & Notifications _(Phase 10, ~2.5d, premium)_ — ✅ DONE (2026-06-07)

**Goal:** let each org independently acknowledge, snooze or dismiss regulatory
updates, with the dashboard alert and feed respecting that per-org state.
_(Planned via the `plan-next-sprint` multi-agent workflow — 5 codebase analysts +
synthesis; chosen as the highest value-per-point, self-contained extension of the
shipped S11 regwatch infra.)_

| ID    | Story                                                                                                    | Pts | Acceptance                                                                                                       |
| ----- | -------------------------------------------------------------------------------------------------------- | --- | -------------------------------------------------------------------------------------------------------------- |
| S12-1 | `RegulatoryUpdateAcknowledgement` model + migration (orgId, updateId, ackState, snoozedUntil, createdAt) | 2   | unique `(orgId, updateId)`; migration clean on local + fresh DB; rollback drops only this table                 |
| S12-2 | `getRegWatchForOrg` carries `ackState` + `snoozedUntil`; filter dismissed, suppress active snoozes        | 3   | dismissed excluded; future snoozes suppressed, re-surface on expiry (UTC); unit tests; zero-ack orgs unchanged  |
| S12-3 | `PATCH /api/governance/regulatory/[id]/acknowledge` `{action, snoozedUntil?}`, org-scoped, audited        | 3   | validates membership + action; upsert avoids race dupes; writes AuditLog; 422 on invalid/past snooze            |
| S12-4 | Dashboard alert (`getRegWatchAlert`) respects ack state                                                   | 2   | excludes dismissed + active snoozes; new/relevant still surface; rule-only path unaffected                      |
| S12-5 | Acknowledge/snooze/dismiss controls on `/governance/regulatory`                                           | 4   | state badge + actions; snooze 1/7/30d; dismiss confirm; optimistic then re-fetch; mobile-friendly               |
| S12-6 | In-app toast on each state change                                                                         | 2   | reuses toast component; auto-dismiss ~3s; no toast on failed request                                            |
| S12-7 | Verify (migration + CI + e2e walkthrough)                                                                 | 2   | migration on fresh+seeded; CI green; ack/snooze/dismiss persists & reflects; no-AI path still works            |

**Total:** 18 pts. **Demo:** publish an update → org acknowledges/snoozes/dismisses → dashboard alert + feed reflect per-org state.

> **Done — built & verified (2026-06-07):**
>
> - **S12-1 Schema.** New `RegulatoryUpdateAck` model (`orgId`, `updateId`, `ackState` enum `RegAckState{acknowledge|snooze|dismiss}`, `snoozedUntil`, timestamps) with `@@unique([orgId, updateId])` + cascade deletes; back-relations on `Organization` + `RegulatoryUpdate`. Synced via `prisma db push` (project convention) on local Postgres :5433 + client regenerated.
> - **S12-2 Read logic.** Pure `isHidden(ack, now)` in `src/lib/regwatch.ts` (dismiss → always hidden; snooze → hidden until expiry; acknowledge/none → visible) with `now` injected for determinism — **+6 vitest** (12 total in file). `getRegWatchForOrg` now loads per-org acks, partitions updates into `updates` (visible) vs `hidden`, stamps `ackState`+`snoozedUntil` on each `RegUpdateView`, and computes impact over visible only.
> - **S12-3 API.** `PATCH /api/governance/regulatory/[id]/acknowledge` — `requireOrg` + `monitoring` gate; zod-validated `{action, snoozedUntil?}` (422 on snooze-without-date and past-date); idempotent **upsert on `(orgId, updateId)`** (race-safe); **audited** (`regwatch.acknowledge`). Live-verified: 200s + both 422 validations.
> - **S12-4 Alert.** `getRegWatchAlert` inherits the filtered impact, so the dashboard card automatically excludes dismissed + actively-snoozed updates. Live: 11 → 5 impacted after dismiss+snooze.
> - **S12-5 Feed UI.** Extracted `RegWatchFeed.tsx` (client): Acknowledge / Snooze (1/7/30-day popover) / Dismiss (confirm) per card with state badges, optimistic move between lists + `router.refresh()` reconcile, and a collapsible "snoozed & dismissed" section with **Restore**. Mobile-friendly.
> - **S12-6 Toasts.** Each action fires a react-hot-toast (`Acknowledged` / `Snoozed for N days` / `Dismissed`); failures revert state with an error toast and no success toast.
> - **S12-7 Verify.** `db push` clean; **CI green (95 vitest)** + build compiles `/api/governance/regulatory/[id]/acknowledge`. Live walkthrough: dismiss+snooze+acknowledge → impacted 11→5, visible/hidden 2/2, dashboard alert = 5, **3 audit rows**, then acks cleaned up → restored to 11/4. Rule-only path unaffected (feature has no AI).
>
> **Carry-forward / notes:**
> - `ackState` is per-org (this model); `RegulatoryUpdate.status` remains the platform-wide admin triage state — the two are independent by design.
> - Snooze expiry is evaluated server-side at read time against `new Date()` (UTC); expired snoozes re-surface automatically with no cron needed.
> - Migrations use `prisma db push` (no `prisma/migrations` dir in this project); a fresh DB is created by `db push` on empty + `db:seed`.

> **Deferred (future roadmap, from the same planning pass):**
>
> - **Real Regulatory Watch ingestion pipeline** (~28 pts) — RSS/scrape → AI control-tagging with admin review; too large + depends on LLM tagging + feed reliability. Land after orgs are actively triaging.
> - **Third framework via crosswalk** (RBI CSF / SEBI / ISO 27001, ~14 pts) — high value, low risk (pure seed data), but a separate theme. Strong standalone **Sprint 13** candidate.
> - **Razorpay live-keys go-live + billing hardening** (~33 pts) — needs vault/locking infra decisions; own multi-sprint monetization track.
> - **E2E (Playwright) suite + GitHub Actions CI** (~28 pts) — fold targeted coverage in alongside a future feature sprint.

---

## Sprint 13 — Premium GRC Workspace: Navy Shell, Executive Dashboard & AI Command Layer _(Phase 11, flagship UX)_ — ✅ DONE (2026-06-07)

> **Done — built & verified (2026-06-07):** all 12 stories. **CI green (95 tests) + build.** Live-verified as `admin@acme.test`: dark-navy sidebar with the exact nav (Dashboard · Assessments · Governance · AI Copilot · Action Center · Insights · Training · Approvals · Billing · Admin, active-highlight), top-bar global search + ⌘K palette (5 actions open), executive dashboard (4 KPI cards · Compliance Journey stepper · readiness trend SVG · framework bars · risk heat map · AI Insights feed), `/action-center` (priority cards + cross-assessment table), AI page rebranded "Dataspace AI Consultant", consultant portfolio rollup.
>
> **Implementation notes / deviations:**
>
> - **Chrome split via `AppChrome` (pathname-based), not a physical `(workspace)` route-group folder** — `src/components/AppChrome.tsx` renders `WorkspaceShell` for authed prefixes and `Navbar`+`Footer` for marketing, avoiding a risky ~15-folder move while delivering the identical UX split. Route paths unchanged.
> - **Tokens:** navy `--sidebar` group + blue `--primary` (#2563EB) + target semantics retuned across light/dark/corporate/calm; contrast theme fenced (black sidebar, AAA intact). Shadows deepened. New `--sidebar-width`/`--topbar-height`.
> - **Primitives** (`ui.tsx`, hand-rolled SVG, zero deps): `KPICard`, `FrameworkProgressBar`, `StatTrend`, `HeatMap`, `JourneyStepper`; `Tabs` in its own client file.
> - **Data:** `lib/compliance/dashboard.ts` (`getDashboardData` + `getComplianceJourney` + `getActivityFeed`) and `lib/compliance/action-center.ts` (`getOrgActionPlan`, single grouped query, no N+1).
> - **Naming locked:** nav "AI Copilot"; in-page brand "Dataspace AI Consultant".

### Original plan

**Goal:** ship a demoable premium executive workspace — a dark-navy sidebar shell
with **global search + ⌘K command palette**, an Executive Dashboard (KPIs, trend,
framework bars, heat map, **Compliance Journey** + **AI Activity Feed**), a
ChatGPT-style **AI Consultant**, and the new top-level **Action Center** — all on
the existing theme system with zero feature/route/gate/i18n regressions.
_Planned via the `plan-ui-redesign` workflow (v2: 5 cached UI audits + 1
refinement audit + synthesis), incorporating the user's nav/search/command-bar/
journey/activity-feed/portfolio refinements._

**Final sidebar nav (exact order):** Dashboard · **Assessments** (was Compliance) ·
Governance · AI Copilot · **Action Center** (promoted) · **Insights** (was Reports) ·
Training · Approvals · Consultant · Billing. _Labels rename; route paths stay put
(only `/action-center` is new) to avoid redirect/deep-link regressions._

**Key design decision:** `#0F172A` is modeled as a dedicated **`--sidebar`** token
(not `--primary`, which is the interactive/CTA color); **`--primary` maps to accent
blue `#2563EB`**. Charts/heat map/stepper are **hand-rolled SVG (zero new deps)**.
The contrast theme (WCAG-AAA) is fenced off. Marketing keeps Navbar+Footer.

| ID     | Story                                                                              | Pts | Area              |
| ------ | --------------------------------------------------------------------------------- | --- | ----------------- |
| S13-1  | Retune tokens: navy `--sidebar`, blue `--primary`, semantics, shadows (contrast fenced) | 5 | Tokens          |
| S13-2  | Nav i18n keys (en+hi): assessments, insights, actionCenter, aiCopilot, Frameworks  | 2   | i18n              |
| S13-3  | `WorkspaceShell` + `(workspace)` layout split (sidebar + topbar + Profile)         | 5   | Shell             |
| S13-4  | Final sidebar nav — order/labels/gating/active/mobile drawer                       | 5   | Shell             |
| S13-5  | Global search box + **⌘K command palette** (5 actions → existing flows)            | 5   | Search + cmd bar  |
| S13-6  | Shared SVG primitives: KPICard, Tabs, StatTrend, HeatMap, **JourneyStepper**       | 6   | Components        |
| S13-7  | Dashboard data queries + `getComplianceJourney`                                    | 5   | Dashboard data    |
| S13-8  | Redesigned Executive Dashboard (KPIs + trend + framework bars + heat map + Journey) | 6  | Dashboard         |
| S13-9  | **AI Activity Feed** ("AI Insights") panel + `getActivityFeed`                     | 5   | Activity feed     |
| S13-10 | AI Consultant — centered ChatGPT-style + quick actions                             | 6   | AI Consultant     |
| S13-11 | **Action Center** (new top-level) — priority cards + cross-assessment table        | 6   | Action Center     |
| S13-12 | Consultant portfolio rollup + Sprint 13 verify (CI + live)                         | 3   | Consultant + QA   |

**Total:** 65 pts (flagship UX sprint). **Demo:** log in → navy workspace → ⌘K
palette → executive dashboard (KPIs/trend/heat map/journey/AI insights) →
ChatGPT-style AI consultant → Action Center priority queue.

> **Sequencing (foundation-first):** tokens (S13-1) restyle every screen for free →
> i18n (S13-2) → shell + nav (S13-3/4) → search/⌘K (S13-5) + SVG primitives (S13-6)
> → flagship screens compose them (S13-7/8/9/10/11) → consultant rollup + verify
> (S13-12). Every story is independently shippable behind existing routes/gates.
> **If velocity demands the 32–40 band, cut from the bottom:** S13-12 → S13-9 → S13-11.
> **Risks:** atomic token retune (edit primary/hover/foreground/ring together), fence
> the contrast AAA theme, `(workspace)` SSR/hydration (gate on session-loaded +
> force-dynamic), i18n Links via `@/i18n/navigation`, sidebar gating mirrors page
> RBAC (cosmetic only), Action Center single grouped query (no N+1) + consultant
> isolation, ⌘K must not fire inside inputs.

> **Deferred → Sprint 14 (from the v2 plan):**
>
> - **Global search backing API** (`GET /api/search` across controls/vendors/policies/risks) — S13 ships the UI + ⌘K; the cross-framework aggregation endpoint (~8 pts) is separate.
> - **Route-path renames** `/compliance→/assessments`, `/reports→/insights` (labels only this sprint; physical move + redirects later).
> - **Persisted readiness history** + richer AuditLog eventing (powers a fuller activity feed/trend).
> - **Compliance 3-pane workspace**, **Governance tabs + spreadsheet RoPA + Data Flow node diagram**, **Approvals Kanban**, **Reports Center chips/preview** (now unblocked by the Tabs primitive).
> - **Consultant Revenue Pipeline** real data source (Subscription/Order/EngagementValue model).
> - **Marketing hero** redesign ("Governance. Compliance. AI." + Book Demo) — own layout.

---

## Sprint 14 — Top-Bar Power Trio + Search Backing _(Phase 11, ~3d, UX)_ — ✅ DONE (2026-06-07)

> **Done — built & verified (2026-06-07):** 11/12 stories (S14-11 route-rename deferred → S15). **CI green (102 tests) + build.** Live-verified as `admin@acme.test`: top bar now reads 🔍 Search · 🗂 Framework · + Create · 🔔 (2) · 👤 Profile. Framework switch to ISO 27701 **dropped Open gaps 240 → 222** and filtered the "By framework" bar to ISO only; ⌘K search returns grouped results; notification bell shows live count.
>
> **Implementation notes:**
>
> - **S14-1/3/5/7** widgets mounted in the `WorkspaceShell` top bar: `FrameworkSwitcher`, `QuickCreate`, `NotificationBell` (each its own client component).
> - **S14-2** `useSelectedFramework` (client hook, `?framework=` URL param); pure constants + `normalizeFramework` live in `src/lib/frameworks.ts` (non-client) so **server pages** can import them — caught a real bug where importing a `"use client"` module's helper into a server page crashed it at runtime.
> - **S14-4** `getDashboardData` + `getOrgActionPlan` accept a framework filter (controls scoped via `FrameworkMapping`); dashboard + action-center pages read `searchParams.framework`.
> - **S14-6/8** `lib/notifications.ts` — derive-on-read from TaskAssignment (due) / ApprovalRequest (pending) / RegulatoryUpdate (new, unacked); pure `orgScope` (consultant rollup + isolation) and `mergeNotifications` with **+6 unit tests**. APIs: `/api/frameworks`, `/api/notifications`, `/api/search`.
> - **S14-9** `/api/search` across controls / vendors / policies / risks (org-scoped, capped), wired into the ⌘K palette.
> - **Deferred → S15:** S14-11 physical route renames `/compliance→/assessments`, `/reports→/insights` (labels already renamed in S13; the folder move + 308 redirects risk deep-link/evidence-URL breakage for marginal gain).

### Original plan

**Goal:** make the S13 workspace shell actionable — framework-scoped views,
one-click Quick Create, a live Notification Center, and a working global search —
all driven from the top bar. _Planned via the `plan-ui-redesign` workflow (v3:
S13 cached + S14 top-bar audit + synthesis). **Depends on Sprint 13** (the shell);
S14-1 is blocked by the S13 shell tasks._

**Final top bar (completed across S13+S14):** 🔍 Global Search · ⌘K Command
Palette _(S13)_ · **Framework Selector** · **🔔 Notifications** _(S14)_ · 👤 Profile.
**Naming convention:** nav label stays **"AI Copilot"**; in-page brand is
**"Dataspace AI Consultant"** (no rename).

| ID     | Story                                                                        | Pts | Area              |
| ------ | --------------------------------------------------------------------------- | --- | ----------------- |
| S14-1  | Top-bar action slot + `WorkspaceShell` context (mount points)               | 3   | Shell/Foundation  |
| S14-2  | Global `selectedFramework` state (`?framework=` URL param) + hook           | 3   | Shell/Foundation  |
| S14-3  | **Framework Switcher** dropdown (All/DPDP/ISO 27701/RBI/SEBI/Accessibility) | 3   | Framework Switcher |
| S14-4  | Scope dashboard/assessments/action-center/insights to selected framework    | 5   | Framework Switcher |
| S14-5  | **+ Create** quick-create menu (Assessment/Vendor/Policy/RoPA/Risk/Training), gated | 3 | Quick Create  |
| S14-6  | Notification aggregator `lib/notifications.ts` (derive-on-read) + tests      | 5   | Notifications     |
| S14-7  | **🔔 Notification Center** bell + panel (4 categories, mark-read/dismiss)    | 4   | Notifications     |
| S14-8  | Consultant cross-engagement notification rollup (isolated)                   | 3   | Notifications     |
| S14-9  | Global **search backing API** (`GET /api/search`) — completes S13 box        | 4   | Search (S13 done) |
| S14-10 | i18n keys (en+hi) for switcher/quick-create/notifications/search             | 2   | i18n              |
| S14-11 | Route renames `/compliance→/assessments`, `/reports→/insights` (+308)        | 2   | Routing (S13 done) |
| S14-12 | Verify (unit notif + consultant isolation; e2e switcher/create/bell/search)  | 3   | Verification      |

**Total:** 40 pts. **Demo:** pick a framework → views narrow → `+ Create` an
assessment → bell shows due/approval/regulatory/training alerts → global search
returns grouped results.

> **Foundation-first:** action slot + context (S14-1) → `selectedFramework` hook
> (S14-2) → i18n (S14-10) → notification aggregator (S14-6) land before their
> consumers. **Decisions:** URL searchparam (SSR-safe, no hydration mismatch);
> notifications **derive-on-read** (no new model for MVP); Quick Create gated items
> **disabled + upsell tooltip** (not hidden); route renames **308-redirect**
> subpaths but leave `/api/compliance/...` namespaces untouched. **To hit a 24–32
> band**, defer S14-9 (search API) + S14-11 (renames) → ~34 pts (pure top-bar trio
> + foundation + verify).
>
> **Deferred → Sprint 15+:** compliance 3-pane, governance tabs + spreadsheet RoPA
> + data-flow node diagram, approvals kanban, reports center build-out, consultant
> revenue-pipeline data source, marketing hero, a persisted `Notification` model +
> push/email delivery.

---

## Future (post-traction) — Executive Board Portal _(gated: ~20–50 onboarded customers)_

A CXO-facing reporting surface for board/executive consumption — intentionally
**deferred until there's onboarded-customer traction** (rich enough data + a
paying audience to justify it). Not scheduled into a sprint yet; no active tasks.

**"CEO View" scope (sketch):**

- Overall compliance score (org-wide, trend over time).
- Top risks (highest-severity open items across frameworks).
- Regulatory exposure (penalty bands + impacted-control count from Regulatory Watch).
- One-click **Board Report PDF** (executive narrative; reuses the existing pdf-lib report pipeline + `buildReportModel`).

**Likely shape when built:** a `BOARD`/executive role or a board-scoped view of an
existing admin role; a dedicated `/board` route in the workspace shell; reuses the
KPI / StatTrend / HeatMap primitives from Sprint 13 and the report builders from
Sprint 3. Revisit and plan via the `plan-*` workflow once the customer threshold
is hit.

---

## Sprint 15 — Premium Screen Polish _(Phase 11, ~2d, UX)_ — ✅ DONE (2026-06-07)

**Goal:** apply the S13 design system to the remaining screens + ship the
marketing hero. **CI green (102 tests) + build.** Live-verified as
`admin@acme.test`.

| ID    | Story                                                          | Status |
| ----- | ------------------------------------------------------------- | ------ |
| S15-1 | Marketing hero "Governance. Compliance. AI." + Start/Book Demo | ✅ via Home i18n (en+hi); CTAs → /signup + /contact |
| S15-2 | Approvals → Kanban (Pending/Approved/Rejected)                | ✅ 3-column board, cards keep approve/reject + chain |
| S15-3 | Insights (Reports) — report-type chips + rename                | ✅ h1 "Insights" + Executive/Detailed/RoPA/Risk/Vendor chips |
| S15-4 | Governance Workspace — heading rename                          | ✅ heading; full Tabs reorg of the hub → S16 (with data-flow redesign) |
| S15-5 | Route aliases `/assessments`→`/compliance`, `/insights`→`/reports` | ✅ 308 redirects in next.config (subpaths; `/api/*` untouched) |
| S15-6 | Verify (CI + live)                                             | ✅ |

> **Live-verified:** hero shows "Governance. Compliance. AI." + Book Demo;
> `/en/assessments` 308-redirects to `/en/compliance`; approvals shows
> Pending/Approved/Rejected columns; Insights shows the 5 report chips; governance
> heading reads "Governance Workspace".
>
> **Deferred → Sprint 16:** Governance hub **Tabs reorganisation** + the two big
> builds from the original plan — **Compliance 3-pane workspace** and the
> **interactive Data Flow node diagram**.

---

## Sprint 16 — Governance Tabs, 3-pane Assessment & Data-Flow Diagram _(Phase 11, ~2d, UX)_ — ✅ DONE (2026-06-07)

**Goal:** finish the per-screen premium redesigns deferred from S13/S15. **CI green
(102 tests) + build.** Live-verified as `admin@acme.test`.

| ID    | Story                                                       | Status |
| ----- | ---------------------------------------------------------- | ------ |
| S16-1 | Governance hub → **Tabs** (Overview/Vendors/Systems/Evidence) | ✅ tab switching verified |
| S16-2 | Compliance **3-pane** — sticky left category rail + anchored sections | ✅ 9 categories w/ counts, jump anchors |
| S16-3 | Interactive **Data Flow node diagram** (hand-rolled SVG, no library) | ✅ source→storage bezier edges + nodes |
| S16-4 | Verify (CI + live)                                          | ✅ |

> **Implementation notes:** S16-3 replaced the two-column Sources→Storage list
> with a `FlowDiagram`/`FlowNode` SVG (bezier edges from each source to each
> storage; node fill/stroke/accent-bar via CSS-var `style`) — zero dependencies.
> S16-2 is a lighter, safe "3-pane" — a sticky category-jump rail beside the
> checklist (anchors + `scroll-mt`), preserving the existing control cards +
> inline AI recommendation rather than a risky full rewrite. Governance hub tabs
> reuse a local tab state (the sections were too large to wrap in the render-prop
> Tabs primitive cleanly).
>
> **This clears the entire deferred UX backlog.** Remaining: post-traction
> **Executive Board Portal** only.

---

## Sprint 17 — Third Framework (RBI CSF) + Executive Board Portal _(Phase 12, ~3d)_ — ✅ DONE (2026-06-07)

> **Done — built & verified (2026-06-07):** all 8 stories. **CI green (103 tests) + build.**
> Live-proven: one answer set → **DPDP 51% / ISO 27701 47% / RBI CSF 13%** (three
> distinct scores); `/board` renders KPIs + scorecards + top risks + journey;
> Board Report PDF downloads (valid `%PDF-`).
>
> - **S17-1/2/3** `prisma/seed-data/rbi-csf.ts` (15 controls mapped, privacy-only controls omitted by design) + `seedRbiCsf()` (idempotent, pruning) wired into `seed.ts`; `rbi_csf` added to `FRAMEWORK_OPTIONS` + dashboard order + `Frameworks` i18n. 3 frameworks now live in DB.
> - **S17-4** assessment.test.ts asserts three **divergent** per-framework scores (RBI 100 / ISO 57 / DPDP 40 on the fixture).
> - **S17-5** professional/enterprise/consultant plan `features.frameworks` now list dpdp+iso27701+rbi_csf (real gate stays `governance`/Pro+).
> - **S17-6** `src/lib/compliance/board.ts` `getOrgBoardSummary()` — reuses dashboard data + adds status mix, top risks (worst-case penalty band), regulatory exposure; `/board` nav gated ADMIN (page enforces enterprise). **No new BOARD role.**
> - **S17-7** `/board` page (hero KPIs + 2×2 grid + journey) + `/api/compliance/board.pdf` (pdf-lib, navy header, scorecards, audited `board.report.export`).
>
> **Carry-forward:** RBI clause refs are indicative — trace to official RBI circulars before customer publication. SEBI CSCRF is now a fast-follow (same pattern).

### Original plan

**Goal:** ship the **3rd framework (RBI CSF)** through the proven crosswalk
("answer once → score N frameworks") and surface org-wide readiness in a
board-ready **Executive Portal** with one-click PDF — one coherent demo arc that
proves crosswalk scaling **and** unlocks financial-sector/enterprise
differentiation. _Planned via the `plan-phase-12` workflow; both initiatives
rated "now" with all dependencies already shipped (ISO crosswalk S10, framework
switcher S14, perFramework scoring, S13 chart primitives, S3 PDF pipeline, S4
gating)._

| ID    | Story                                                          | Pts | Initiative   |
| ----- | ------------------------------------------------------------- | --- | ------------ |
| S17-1 | RBI CSF → UniversalControl crosswalk reference table           | 5   | 3rd framework |
| S17-2 | `seedRbiCsf()` — framework + mappings (idempotent)            | 4   | 3rd framework |
| S17-3 | Register `rbi_csf` in framework options + i18n                | 2   | 3rd framework |
| S17-4 | Test: one answer set scores DPDP + ISO + RBI CSF (divergent)  | 3   | 3rd framework |
| S17-5 | Gate RBI CSF behind Professional+ plans                       | 2   | 3rd framework |
| S17-6 | Board Portal data layer (`getOrgBoardSummary`) + gated `/board` nav | 5 | Board Portal |
| S17-7 | Board Portal UI (KPI/risks/exposure/readiness) + Board Report PDF | 5 | Board Portal |
| S17-8 | Verify (CI + live)                                            | 4   | Cross-cutting |

**Total:** 30 pts. **Demo:** answer one assessment → it scores **DPDP + ISO 27701
+ RBI CSF** → roll into the **Board Portal** → download a board-ready PDF.

> **Decisions locked by the plan:** reuse **ADMIN + enterprise** gating for
> `/board` (no new BOARD role/RBAC change); board exposure = **worst-case penalty
> band per framework** (conservative, not summed); board PDF paginates **one
> scorecard page per framework**; RBI mappings must trace to official RBI
> circulars (compliance review, ≤40 controls); the 3-framework test asserts
> **divergence** (catches an accidentally-DPDP-mirroring RBI map).
>
> **Deferred (from the same pass):**
>
> - **Real Regulatory Watch RSS ingestion** (~33 pts) — scheduler/cron + AI-draft + `regwatch` needs a file→dir refactor; bigger, riskier, lower value/pt this cycle.
> - **Playwright e2e + GitHub Actions CI** (~46 pts, ~2 sprints) — best as **Sprint 18**, once the 3-framework + board surfaces it protects are stable.
> - **Razorpay live-keys go-live + billing hardening** (~28 pts) — sequence **after** e2e so billing is test-covered before go-live.
> - **SEBI CSCRF** — fast-follow 3rd-framework alternative once RBI proves the pattern a second time.

---

## Sprint 18 — Playwright e2e + GitHub Actions CI _(Phase 12, ~2d)_ — ✅ DONE (2026-06-07)

**Goal:** automate the golden-path verification we've been doing by hand + a CI
pipeline. **CI green (103 vitest) + build + 7/7 Playwright e2e (live).**

| ID    | Story                                                       | Status |
| ----- | --------------------------------------------------------- | ------ |
| S18-1 | GitHub Actions CI (`check` + `e2e` jobs, Postgres service) | ✅ `.github/workflows/ci.yml` |
| S18-2 | Playwright scaffold + scripts (vitest-isolated)            | ✅ `@playwright/test`, `playwright.config.ts`, `e2e`/`e2e:ui` |
| S18-3 | Golden-path specs                                          | ✅ 7 specs (home, login→shell, dashboard, ⌘K, action center, board) |
| S18-4 | Wire e2e into CI + verify                                  | ✅ all 7 pass live; vitest/build unaffected |

> **Notes:** vitest (`src/**/*.test.ts`) and Playwright (`e2e/*.spec.ts`) never
> collide. CI `check` job runs prettier·eslint·tsc·vitest·build against a Postgres
> service (db push); `e2e` job seeds the DB, installs Chromium, builds, runs
> Playwright, uploads the HTML report. Playwright artifacts git/prettier-ignored.
> Locally `npm run e2e` reuses a running dev server. **Live-proven: 7/7 e2e green**
> (incl. credentials login → navy workspace shell, ⌘K palette, Board Portal).

---

## Sprint 19 — Razorpay Go-Live + Billing Hardening _(Phase 12, ~2d)_ — ✅ DONE (2026-06-07)

**Goal:** make billing production-ready. **CI green (111 vitest, +8) + build + 7/7 e2e.**

| ID    | Story                                                                 | Status |
| ----- | -------------------------------------------------------------------- | ------ |
| S19-1 | Extract pure `lib/billing-status.ts` + refactor billing.ts/webhook   | ✅ statusFromEvent, grantsPaidPlan, mode/go-live helpers |
| S19-2 | `razorpayMode()` + `goLiveChecklist()` + mode badge on /admin/payments | ✅ LIVE/TEST/DISABLED badge + blocking-issues panel |
| S19-3 | Unit tests + `docs/RAZORPAY-GOLIVE.md` runbook                        | ✅ +8 tests; full go-live runbook |
| S19-4 | Verify (CI + e2e)                                                     | ✅ |

> **Notes:** the webhook was already signature-verified + idempotent (status-change
> guard) and `getOrgPlan` already re-gated to Free on cancel — Sprint 19 made that
> logic **testable** (pure `billing-status.ts`, 8 unit tests proving event→status
> mapping + `active/trialing→paid`, `past_due/canceled→Free` re-gating) and added
> **go-live tooling**: a mode detector (`rzp_live_`→LIVE), a blocking-issues
> checklist surfaced on `/admin/payments`, annotated `.env.example`, and an ops
> runbook (env, dual webhooks, lifecycle→gating, pre-launch checklist, rollback).
> No card data touches our servers (Razorpay-hosted checkout).

---

## Sprint 20 — Regulatory Watch Ingestion Pipeline _(Phase 12, ~2.5d, premium)_ — ✅ DONE (2026-06-07)

**Goal:** productionise the hand-seeded regulatory feed — AI-assisted drafting +
control-tagging with human review before publish. **CI green (115 vitest, +4) +
build + 7/7 e2e.** Live-proven (incl. additive-AI fallback).

| ID    | Story                                                          | Status |
| ----- | ------------------------------------------------------------- | ------ |
| S20-1 | `lib/regwatch-ingest.ts` — `draftFromText` (AI) + pure `matchControlsByKeywords` fallback | ✅ |
| S20-2 | `POST /api/admin/regwatch/ingest` + `draft` status; drafts excluded from org feed/notifications | ✅ audited |
| S20-3 | Admin "Draft from source (AI)" form → draft → review → publish | ✅ draft badge + Publish |
| S20-4 | Tests + ingestion runbook + verify                            | ✅ +4 tests; `docs/REGWATCH-INGESTION.md` |

> **Live-verified:** pasted an RBI update → draft created with auto-tagged
> controls (UC-SEC-02/03, UC-TPM-02…), **`status: draft`**, **invisible to orgs**
> (draft-gated in `getRegWatchForOrg` + notifications), **audited**
> (`admin.regwatch.ingest`), then cleaned up. AI is **additive** — with the key
> unavailable it fell back to the keyword matcher and still produced a sensible
> draft. The pipeline **never auto-publishes**; a human reviews every draft.
> Scheduler integration (RSS → ingest endpoint) documented for GitHub Actions /
> Vercel Cron in `docs/REGWATCH-INGESTION.md`.

---

## Sprint 21 — SEBI CSCRF (4th Framework) _(Phase 12, ~1d)_ — ✅ DONE (2026-06-07)

**Goal:** add SEBI CSCRF as the 4th framework via the crosswalk (fast-follow on
RBI's pattern). **CI green (115 vitest) + build + 7/7 e2e.** Live: 4 active
frameworks (DPDP 28 · ISO 27701 26 · RBI CSF 15 · **SEBI CSCRF 15** mappings).

| ID    | Story                                                       | Status |
| ----- | --------------------------------------------------------- | ------ |
| S21-1 | `prisma/seed-data/sebi-cscrf.ts` (NIST-CSF-style clauses)  | ✅ 15 controls, privacy omitted |
| S21-2 | `seedSebiCscrf()` (idempotent + prune) wired into seed     | ✅ |
| S21-3 | Register `sebi_cscrf` — options/order/i18n/plan-gating     | ✅ |
| S21-4 | Seed live + verify                                         | ✅ switcher lists all 4 |

> **Zero engine changes** — the crosswalk, framework switcher (S14), perFramework
> scoring, Board Portal scorecards and plan gating already handle N frameworks.
> Proves the "answer once → score every framework" architecture a third time.

---

## Summary
| Milestone | Sprints | Outcome |
|---|---|---|
| **MVP (rule-based DPDP SaaS)** | 0–3 | Assess → evidence → score → reports → dashboards |
| **Sellable SaaS** | +4 | Subscriptions + gating; Academy free |
| **AI + Governance** | 5–6 | AI Copilot + RoPA/vendor/systems/maturity/heatmap |
| **Enterprise + Consultant** | 7–9 | Integration, approvals, benchmarking, multi-client |
| **Multi-framework + launch** | 10 | ✅ ISO 27701 via crosswalk + hardening + launch |
| **Regulatory Watch** | 11 | ✅ Update feed → impacted-control alerts + re-assess |
| **Per-org reg-update triage** | 12 | ✅ Acknowledge / snooze / dismiss + filtered alerts |
| **Premium workspace UI** | 13 | ✅ Navy shell + ⌘K + Dashboard (journey/AI feed) + Action Center |
| **Top-bar power features** | 14 | ✅ Framework switcher + Quick Create + Notifications + search API |
| **Premium screen polish** | 15 | ✅ Hero + Approvals Kanban + Insights chips + Governance rename + aliases |
| **Per-screen redesigns** | 16 | ✅ Governance tabs + 3-pane assessment rail + Data-Flow node diagram |
| **3rd framework + Board Portal** | 17 | ✅ RBI CSF crosswalk + Executive Board Portal + PDF |
| **e2e + CI automation** | 18 | ✅ Playwright golden paths + GitHub Actions (check + e2e) |
| **Razorpay go-live** | 19 | ✅ Testable billing-status + mode/checklist + runbook |
| **Regulatory ingestion** | 20 | ✅ AI draft + control-tag + review/publish pipeline |
| **4th framework (SEBI)** | 21 | ✅ SEBI CSCRF via crosswalk — zero engine changes |
| **Executive Board Portal** | future | ⏳ CXO view + Board Report PDF — gated on ~20–50 customers |

**Status:** Sprints 0–12 complete — the full backlog plus the first post-backlog sprint are shipped. The platform is a
multi-framework GRC SaaS: DPDP **and** ISO 27701 scored from one answer set, with
self-service billing, AI copilot, full governance depth, enterprise
approvals/benchmarking, a consultant multi-client workspace, Super-Admin
control-library management, and a Regulatory Watch feed that maps regulator
updates to impacted controls and prompts re-assessment.

**Next (optional, post-backlog ideas):** real regulatory ingestion pipeline
(RSS/scrape → AI tagging), a 3rd framework (ISO 27001 / RBI CSF / SEBI) via the
crosswalk, per-org update acknowledgement, and Razorpay live-keys go-live.
