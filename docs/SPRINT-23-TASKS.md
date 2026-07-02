# Sprint 23 — Task Checklist

Working breakdown of [`SPRINT-23-VANTA-EXPERIENCE.md`](./SPRINT-23-VANTA-EXPERIENCE.md).
Each task = goal · sub-tasks · files · acceptance · deps. IDs match the in-app
tracker (#170–#183).

**Legend:** `[ ]` todo · _Files_ = primary touch points · _AC_ = acceptance criteria.

**Minimal high-impact slice:** S23-1 → S23-2 → S23-4 → S23-5 → S23-11.

---

## P0 — Foundation

### S23-1 · Navigation IA + role-based home + i18n  (#170)

- [x] Reorder/rename sidebar in `src/components/WorkspaceShell.tsx`: Mission Control · Controls · Governance · Audit Readiness · Trust Center · AI Advisor · Action Center · Board · Insights.
- [x] Keep **Governance** top-level; do **not** add a `/monitoring` nav item (Monitoring is a tab inside Governance — S23-6).
- [x] Add `/controls`, `/audit-readiness`, `/trust` to `WORKSPACE_PREFIXES` in `src/components/AppChrome.tsx`.
- [x] Rename `/ai` label to **AI Advisor**.
- [x] Secondary utility nav stays Admin · Billing · Account (Training stays removed).
- [x] Role-based default landing: resolver sending Exec/Board/Admin → `/dashboard`, Compliance/DPO/Consultant → `/controls` (post-login redirect + "home" brand link).
- [x] i18n en+hi: `Nav.missionControl`, `Nav.controls`, `Nav.auditReadiness`, `Nav.trustCenter`, `Nav.aiAdvisor`.
- [x] Gate Trust Center + Audit Readiness behind the governance plan tier (`hasPlanFeature(..., "governance")`).
- _Files:_ `WorkspaceShell.tsx`, `AppChrome.tsx`, `src/lib/session.ts` (or middleware) for landing, `messages/{en,hi}.json`.
- _AC:_ nav renders new order/labels; new routes use the workspace shell; logging in as admin→/dashboard, as DPO/consultant→/controls; en/hi keys parity; gated items hidden on Free.
- _Deps:_ none.

### S23-2 · Program/readiness data layer + tests  (#171)

- [x] New `src/lib/program/queries.ts` — pure aggregations, **no new models**:
  - [x] `getProgramReadiness(orgId)` → `{ percent, controlsTotal, controlsRemaining, tasksAssigned, daysToTarget }`.
  - [x] `getTodaysPriorities(orgId, n)` → merged top-N from gaps + due `TaskAssignment` + pending approvals + unacked reg-watch.
  - [x] `getControlHealth(orgId)` → per-control `{ key, title, status: healthy|warning|critical, reason }` (answered state + evidence freshness + drift + approvals).
  - [x] `getReadinessTimeline(orgId)` → ordered milestones for the `Timeline` primitive.
  - [x] `getMyWork(userId, orgId)` → `{ assigned, overdue, reviewPending }`.
  - [x] `getProgramHealth(orgId)` → `{ status: healthy|attention|critical, reason }`.
- [x] `src/lib/program/queries.test.ts` — vitest fixtures covering each function.
- _Files:_ `src/lib/program/queries.ts` (+test); reuses `compliance/queries.ts`, `compliance/action-center.ts`, `regwatch.ts`, `Evidence`/`TaskAssignment` models.
- _AC:_ all functions typed + unit-tested; no Prisma migration.
- _Deps:_ none.

### S23-3 · Trust Score (primary KPI) + Readiness Forecast lib  (#172)

- [x] New `src/lib/program/trust-score.ts`:
  - [x] `trustScore(readiness, evidenceCoverage, monitoringHealth) → 0..100` (pure).
  - [x] `getBenchmarkComparison(orgId)` → `{ score, industryAvg, top10 }` over seeded benchmark snapshots.
  - [x] `getReadinessForecast(orgId)` → `{ current, forecast, horizonDays }` (heuristic from open-task velocity + due dates).
- [x] Unit tests (`trust-score.test.ts`).
- [x] Note `ReadinessSnapshot` table as a deferred accuracy upgrade (don't build yet).
- _Files:_ `src/lib/program/trust-score.ts` (+test); benchmark data already seeded.
- _AC:_ Trust Score is the headline number wherever readiness was shown; forecast + benchmark return sane values; tested.
- _Deps:_ S23-2 (consumes readiness/health).

---

## P1 — Hero screens

### S23-4 · Mission Control dashboard  (#173)

- [x] Rebuild `src/app/[locale]/dashboard/page.tsx` body, readiness-first.
- [x] Hero: **Trust Score** `GaugeRing` ("82", not "82% readiness") + Readiness Forecast line ("Current 82 → Forecast 91 in 60 days").
- [x] `StatRibbon`: controls remaining · tasks · days to completion.
- [x] **Program Health** badge 🟢/🟡/🔴 (`getProgramHealth`) with reason.
- [x] **Today's Priorities** — 3–5 numbered one-click action cards (`getTodaysPriorities`).
- [x] **Readiness Timeline** (`Timeline` primitive, `getReadinessTimeline`).
- [x] Benchmark line (you vs industry avg vs top 10%).
- [x] Keep Apple-clean `RailLayout` + AI Insights right rail.
- _Files:_ `dashboard/page.tsx`, `src/components/ui-kit.tsx` (GaugeRing/Timeline/StatRibbon).
- _AC:_ dashboard shows Trust Score gauge, forecast, program-health badge, priorities, timeline; no "Readiness %" headline remains.
- _Deps:_ S23-1, S23-2, S23-3.

### S23-5 · Controls Center (`/controls`) — primary screen  (#174)

- [x] New `src/app/[locale]/controls/page.tsx` — card grid over Universal Control Library scoped to org frameworks.
- [x] Control card: title · status (Implemented/In progress/Not started) · evidence (uploaded/missing) · framework chips (DPDP/ISO/RBI/SEBI) · ownership (Owner·Reviewer·Last Reviewed, from S23-12).
- [x] Filters: framework, status, has-evidence, owner.
- [x] Card → deep-link into `/compliance/[id]` (assessment edit mode).
- [x] New `getControlsBoard(orgId, framework?)` in program lib.
- [x] **My Work** widget at top (`getMyWork`): Assigned·Overdue·Review Pending; clicking a count filters the board.
- [x] Toggle → Framework Coverage Matrix (S23-13).
- _Files:_ `controls/page.tsx`, `src/lib/program/queries.ts`, ui-kit DataTable/Card.
- _AC:_ cards render with status/evidence/mappings/ownership; filters work; My Work counts correct; card opens the right assessment.
- _Deps:_ S23-1, S23-2.

---

## P2 — Living layers

### S23-6 · Continuous Monitoring (Governance tab)  (#175)

- [x] Add a **Monitoring** tab inside `src/app/[locale]/governance/` (not a top-level route).
- [x] Control Health board: Healthy / Warning / Critical groups (`getControlHealth`) with "why" reason each.
- [x] Domain rows: Privacy Notice, Vendor Reviews, Regulatory Watch, Policy freshness.
- [x] Surface a Control Health summary tile back on Mission Control.
- _Files:_ `governance/page.tsx` (+ tab component), `src/lib/program/queries.ts`.
- _AC:_ Monitoring appears as a Governance tab; health groups + reasons render; summary tile on dashboard.
- _Deps:_ S23-2.

### S23-7 · Evidence Hub  (#176)

- [x] New view `src/app/[locale]/governance/evidence/page.tsx` (or Governance tab).
- [x] List all `Evidence` grouped by category: Policy Documents, Contracts, Vendor Assessments, Audit Reports.
- [x] Columns: category, linked control, uploaded date, download. Search + category facet.
- [x] No new upload flow — aggregation/browsing only (reuse `compliance/storage.ts`).
- _Files:_ `governance/evidence/page.tsx`, `src/lib/compliance/storage.ts`, `Evidence` model.
- _AC:_ all evidence browsable by category, searchable, downloadable, with linked-control column.
- _Deps:_ S23-1.

---

## P2b — Enterprise control depth

### S23-12 · Control Ownership  (#181)

- [x] New Prisma model `ControlOwnership { id, orgId, controlId, ownerUserId?, ownerLabel?, reviewerUserId?, reviewerLabel?, lastReviewedAt? }` + `@@unique([orgId, controlId])`; `prisma db push`.
- [x] Read helper + PATCH endpoint to set owner/reviewer/lastReviewed (Admin/DPO only, audited).
- [x] Surface Owner · Reviewer · Last Reviewed on Controls Center cards (S23-5) + assessment workspace; inline-editable.
- _Files:_ `prisma/schema.prisma`, `src/app/api/controls/ownership/route.ts` (new), `controls/page.tsx`, assessment view.
- _AC:_ ownership persists per org+control; visible on cards; editable by Admin/DPO; audit log entry on change.
- _Deps:_ S23-5.

### S23-13 · Framework Coverage Matrix  (#182)

- [x] `/controls?view=matrix` toggle → control × framework grid (rows=controls, cols=DPDP/ISO/RBI/SEBI, cells=✓/status).
- [x] Pure read over existing `FrameworkMapping` rows; no new model.
- _Files:_ `controls/page.tsx` (matrix view component), `src/lib/program/queries.ts` or `frameworks.ts`.
- _AC:_ matrix renders coverage accurately from mappings; toggles cleanly with the card view.
- _Deps:_ S23-5.

### S23-14 · Audit Readiness module (`/audit-readiness`)  (#183)

- [x] New `src/app/[locale]/audit-readiness/page.tsx` — per-framework scorecard: Controls Tested % · Evidence Complete % · Policies Approved % · Audit Ready %, for DPDP/ISO/RBI/SEBI.
- [x] `getAuditReadiness(orgId)` — pure aggregation over controls + evidence + approvals; no new model.
- [x] Export hook into existing report generators (xlsx/pdf).
- _Files:_ `audit-readiness/page.tsx`, `src/lib/program/queries.ts`, `src/lib/{xlsx,compliance/report}.ts`.
- _AC:_ per-framework % cards correct; export produces a readiness report.
- _Deps:_ S23-5.

---

## P3 — Outward-facing & AI

### S23-8 · Trust Center (`/trust`) — internal view  (#177)

- [x] New `src/app/[locale]/trust/page.tsx` — internal view: Certifications (readiness certs), Policies (approved docs), live Compliance Status, latest Board Report.
- [x] **No new model this sprint.** Public tokenized `/trust/[shareToken]` + `TrustShare` deferred to Sprint 24.
- _Files:_ `trust/page.tsx`, reuse readiness-cert + approved-policy + board queries.
- _AC:_ internal Trust Center renders all four sections from live data; gated behind governance tier.
- _Deps:_ S23-1.

### S23-9 · AI Advisor (`/ai` retooled)  (#178)

- [x] Replace empty chat landing with a **task launcher**: Generate Privacy Policy · Build RoPA · Review Vendor · Summarize Risks · Create Board Report · Explain RBI Requirement.
- [x] Each quick action pre-seeds the copilot/generator with context; chat still reachable but never the empty first screen.
- [x] Rename surface to "AI Advisor".
- _Files:_ `src/app/[locale]/ai/page.tsx`, existing copilot/generator endpoints.
- _AC:_ landing shows quick-action launcher; each action routes correctly with context; renamed.
- _Deps:_ S23-1.

---

## P4 — Exposure & verify

### S23-10 · Board "Attention Required" + Trust Score  (#179)

- [x] Add a top panel to `src/app/[locale]/board/`: High Risks: N · Regulatory Updates: N · Policies Awaiting Approval: N, plus Trust Score vs industry.
- [x] Pure aggregation over existing risk/regwatch/approvals + S23-3.
- _Files:_ `board/page.tsx`, `src/lib/compliance/board.ts`, `trust-score.ts`.
- _AC:_ board shows exposure panel + Trust Score; numbers match source data.
- _Deps:_ S23-3.

### S23-11 · Verify Sprint 23  (#180)

- [x] `npm run format` clean.
- [x] `npm run ci` green (prettier · eslint · tsc · vitest).
- [x] `npm run build` succeeds.
- [x] New e2e (`e2e/`): Mission Control (Trust Score + forecast + priorities + program-health), Controls Center (cards w/ ownership + filter + matrix toggle + My Work), Governance Monitoring tab (health groups), Audit Readiness (scorecard), Trust Center (renders).
- [x] `npx playwright test` green.
- [x] en/hi i18n key parity check.
- [x] Live-check revised nav + role-based default landing.
- _AC:_ all gates green; new screens covered by e2e.
- _Deps:_ all of S23-1..S23-10, S23-12..S23-14.

---

## Dependency summary

```
S23-1 ─┐
S23-2 ─┼─► S23-4 ─► S23-5 ─┬─► S23-12 (Ownership)
S23-3 ─┘                   ├─► S23-13 (Coverage Matrix)
                           └─► S23-14 (Audit Readiness)
S23-6  S23-7  S23-8  S23-9  S23-10  ──────────────────► S23-11 (Verify)
```

_Status: planning artifact only. No implementation has started._
