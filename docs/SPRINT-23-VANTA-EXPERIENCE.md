# Sprint 23 — Vanta Experience Layer

> **Thesis:** Stop adding compliance features. Make the product _feel like progress_.
> We already have the data (Universal Control Library, evidence, benchmarking,
> drift monitoring, board portal, approvals, reg-watch). Sprint 23 is a
> **presentation + information-architecture** sprint that re-frames everything
> the user already owns from **assessment-centric** ("fill these forms") to
> **readiness-centric** ("I am making progress") — the way Vanta / Drata /
> Sprinto feel.

**Design system:** unchanged. Everything is built on the Apple-clean tokens and
primitives shipped in Sprint 22 (`src/components/ui-kit.tsx` —
`RailLayout`, `GaugeRing`, `Sparkline`, `StatRibbon`, `Timeline`;
`src/components/ui.tsx`, `CountUp`). No new color/typography work.

**Guiding rule:** _almost no new Prisma models._ Each screen is a new **read
aggregation** over existing tables + a new **view**. Where a concept doesn't yet
exist (Trust Score formula, Control Health status, public Trust Center token) we
add the smallest possible addition.

---

## Before → After

| Today (assessment-centric)            | Sprint 23 (readiness-centric)                          |
| ------------------------------------- | ------------------------------------------------------ |
| Dashboard (readiness + gaps + risks)  | **Mission Control** — program %, controls remaining, today's priorities, timeline |
| Assessment → Questions                | **Controls Center** — every control is a card (status · evidence · mappings) |
| Continuous monitoring = drift emails  | **Monitoring** — live Control Health board (Healthy/Warning/Critical) |
| Evidence buried per-question          | **Evidence Hub** — categorized, auditor-facing center  |
| (none)                                | **Trust Center** — shareable certs / policies / status |
| AI Copilot = empty chat box           | **AI Compliance Officer** — task-first quick actions   |
| Readiness % number                    | **Trust Score** /100 vs industry avg & top 10%         |
| Board Portal = reporting              | Board Portal + **"Board Attention Required"** exposure panel |

### Navigation IA (revised after review)

```
Before                After
──────                ─────
Dashboard             Mission Control      (/dashboard)
Assessments           Controls             (/controls)        ← NEW heart of product
Governance            Governance           (/governance)      ← stays top-level (Monitoring lives INSIDE as a tab)
AI Copilot            Audit Readiness      (/audit-readiness) ← NEW
Action Center         Trust Center         (/trust)           ← NEW
Insights              AI Advisor           (/ai)              (renamed from "AI Copilot", retooled)
                      Action Center        (/action-center)
                      Board Portal         (/board)
                      Insights             (/reports)         (kept, secondary)
```

**Secondary (utility) nav:** Admin · Billing · Account.
_Note: "Training" is intentionally **not** here — the training/Academy module was
fully removed earlier this session (per your request). Flag if you want it
reinstated; otherwise it stays out._

**Why this differs from the first draft:**

- **Governance stays a top-level domain.** Vanta can promote "Monitoring" to a
  first-class item because their domain _is_ security monitoring. Ours is
  Governance / Risk / Compliance / Privacy / Regulatory. Monitoring is a
  _function_, not the domain — so **Control Health / Continuous Monitoring lives
  as a tab inside Governance**, not as its own nav item.
- **Audit Readiness is a new top-level module** sitting between Controls and a
  formal audit (auditors + consultants live here; big revenue lever).
- **"AI Advisor", not "AI Officer".** Nav items should read as _capabilities_,
  not job titles — "AI Advisor" (capability) over "AI Officer" (a role).

Assessments don't disappear — they become the **edit mode** behind a control
card. `/compliance/*` stays as the canonical assessment workspace; `/controls`
is the new readiness-first entry point that links into it.

### Role-based default landing

Daily activity for compliance teams happens **inside Controls**, not on a
dashboard. So the first screen after login depends on role:

| Role                         | Lands on          |
| ---------------------------- | ----------------- |
| Executive / Board / Admin    | Mission Control   |
| Compliance / DPO / Consultant| **Controls Center** |

Implemented as a default-home resolver in S23-1 (overridable per user later).

---

## Phases & tasks

### P0 — Foundation (IA + data)

**S23-1 — Navigation IA + routing + role-based home.**
Reorder/rename the sidebar in `WorkspaceShell.tsx` to the revised IA: Mission
Control, Controls, **Governance** (top-level; Monitoring is a tab _within_ it),
Audit Readiness, Trust Center, **AI Advisor**, Action Center, Board, Insights. Add
`/controls`, `/audit-readiness`, `/trust` to `AppChrome` workspace prefixes
(no `/monitoring` top-level route — it's a Governance tab). Keep
`/assessments → /compliance`. **Role-based default landing**: a resolver that
sends Executive/Board/Admin → Mission Control and Compliance/DPO/Consultant →
Controls Center. New i18n keys (en + hi): `Nav.missionControl`, `Nav.controls`,
`Nav.auditReadiness`, `Nav.trustCenter`, `Nav.aiAdvisor`. Gate Trust Center +
Audit Readiness behind the governance plan tier.

**S23-2 — Program/readiness data layer.**
New `src/lib/program/queries.ts` (pure aggregations over existing tables, no new
models):

- `getProgramReadiness(orgId)` → `{ percent, controlsTotal, controlsRemaining, tasksAssigned, daysToTarget }` (rolls up across all the org's assessments + framework mappings).
- `getTodaysPriorities(orgId, n)` → top N actionable items merged from action-center gaps, due TaskAssignments, pending approvals, unacked reg-watch.
- `getControlHealth(orgId)` → per-control `{ key, title, status: "healthy"|"warning"|"critical", reason }` derived from: answered/not-answered, evidence freshness (uses existing Evidence.updatedAt), drift reminders (regwatch), and approval state.
- `getReadinessTimeline(orgId)` → ordered milestones for the `Timeline` primitive.
- `getMyWork(userId, orgId)` → `{ assigned, overdue, reviewPending }` counts for the current user (powers the **My Work** widget on Controls Center).
- `getProgramHealth(orgId)` → `{ status: "healthy"|"attention"|"critical", reason }` — a single executive 🟢/🟡/🔴 rollup of control health + overdue tasks + open high risks (powers the **Program Health** indicator on Mission Control).
- Unit tests for each (vitest) with seeded fixtures — this is the testable core.

**S23-3 — Trust Score (primary KPI) + Readiness Forecast lib.**
`src/lib/program/trust-score.ts` — pure `trustScore(readiness, evidenceCoverage, monitoringHealth) → 0..100` + `getBenchmarkComparison(orgId)` → `{ score, industryAvg, top10 }` over existing benchmark snapshots. **Trust Score becomes the headline KPI everywhere** — replaces the bare "Readiness 82%" number with "Trust Score 82". Also add `getReadinessForecast(orgId)` → `{ current, forecast, horizonDays }` — a forecast projected from current remediation trajectory (heuristic from open-task velocity + due dates; optional `ReadinessSnapshot` table noted below for higher accuracy later). Unit-tested.

### P1 — The two hero screens

**S23-4 — Mission Control dashboard** (evolves `/dashboard`).
Replace the current dashboard body with the readiness-first layout:

- Hero: **Trust Score `GaugeRing` (the primary KPI — `82`, not "82% readiness")**
  with **Readiness Forecast** beneath it ("Current 82 → Forecast 91 in 60 days")
  + "N controls remaining · M tasks · D days to completion" `StatRibbon`.
- **Program Health** indicator — a single executive status badge 🟢 Healthy /
  🟡 Attention Required / 🔴 Critical (`getProgramHealth`), with the driving reason.
- **Today's Priorities** — 3–5 numbered, one-click action cards (`getTodaysPriorities`).
- **Readiness Timeline** (`Timeline` primitive, `getReadinessTimeline`).
- Benchmark line (your score vs industry avg vs top 10%).
  Keeps the Apple-clean `RailLayout`; AI Insights rail stays on the right.

**S23-5 — Controls Center** (`/controls`) — _the heart of the product, primary
working screen for compliance teams_.
Card grid over the Universal Control Library scoped to the org's frameworks.
Each control card carries:

- title · **status** (Implemented / In progress / Not started)
- **evidence** (uploaded / missing)
- **mapped-to** framework chips (DPDP, ISO 27701, RBI, SEBI)
- **ownership** — Owner · Reviewer · Last Reviewed (from S23-12)

Filters: framework, status, has-evidence, owner. Card → opens the control in the
existing assessment workspace (`/compliance/[id]` deep link). Server data via a
new `getControlsBoard(orgId, framework?)`. Includes a toggle to the **Framework
Coverage Matrix** (S23-13).

Plus a **My Work** widget at the top of Controls Center (`getMyWork`):
**Assigned: N · Overdue: N · Review Pending: N** for the signed-in user — the
"what do I need to do today?" entry point that drives daily adoption. Clicking a
count filters the board to those controls.

### P2 — The living layers

**S23-6 — Continuous Monitoring** (Governance tab, _not_ a top-level route).
Control Health board inside `/governance`: groups controls into Healthy /
Warning / Critical (`getControlHealth`), plus domain rows (Privacy Notice,
Vendor Reviews, Regulatory Watch, Policy freshness). "Why" reason on each.
Reuses drift logic already in `regwatch` + evidence timestamps. Surface a
"Control health" summary tile back on Mission Control.

**S23-7 — Evidence Hub** (`/governance` tab or `/governance/evidence`).
Auditor-facing center listing all uploaded evidence grouped by category (Policy
Documents, Contracts, Vendor Assessments, Audit Reports). Built on existing
`Evidence` + `compliance/storage.ts`; adds a category facet + search + "linked
control" column. No new upload flow — just aggregation + browsing + download.

### P2b — Enterprise control depth

**S23-12 — Control Ownership.**
Add accountability to every control. One small model
`ControlOwnership { orgId, controlId, ownerUserId?, ownerLabel?, reviewerUserId?, reviewerLabel?, lastReviewedAt? }`
(per-org, per-control). Surface **Owner · Reviewer · Last Reviewed** on each
Controls Center card (S23-5) and in the assessment workspace; editable inline by
Admin/DPO. This is table-stakes for enterprise/consultant buyers and unblocks
"who do I chase" workflows.

**S23-13 — Framework Coverage Matrix** (`/controls?view=matrix`).
A control × framework grid (rows = controls, columns = DPDP · ISO 27701 · RBI ·
SEBI, cells = ✓ / status). Pure read over the Universal Control Library's
existing `FrameworkMapping` rows. Killer enterprise/consultant feature — shows at
a glance how one control satisfies many regimes. Lives as a toggle inside
Controls Center.

**S23-14 — Audit Readiness** (`/audit-readiness`) — _new top-level module, big
revenue lever_.
Per-framework readiness scorecard sitting between Controls and a formal audit:
**Controls Tested % · Evidence Complete % · Policies Approved % · Audit Ready %**,
broken out for DPDP / ISO 27701 / RBI / SEBI. Pure aggregation
(`getAuditReadiness(orgId)`) over controls + evidence + approvals — no new model.
Export-friendly (ties into existing report generators). Where auditors and
consultants will live.

### P3 — Outward-facing & AI

**S23-8 — Trust Center** (`/trust`) — _internal view first (decision locked)_.
Internal view: Certifications (readiness certs already generated), Policies
(approved policy docs), live Compliance Status, latest Board Report. **No new
model this sprint.** The tokenized read-only public route `/trust/[shareToken]`
+ `TrustShare` model is a deferred fast-follow (see Sprint 24 preview), out of
core S23-8 scope.

**S23-9 — AI Advisor** (`/ai` retooled, renamed from "AI Copilot").
Kill the empty chat page. Landing is a **task launcher** of quick actions that
pre-seed the copilot: _Generate Privacy Policy · Build RoPA · Review Vendor ·
Summarize Risks · Create Board Report · Explain RBI Requirement_. Each action
routes into the existing copilot/generators with context pre-filled. Chat is
still available but is never the empty first impression.

### P4 — Exposure & polish

**S23-10 — Board "Attention Required" + Trust Score on Board Portal.**
Add a top panel to `/board`: **High Risks: N · Regulatory Updates: N · Policies
Awaiting Approval: N**, plus the Trust Score vs industry. Board members see
_exposure_, not controls. Pure aggregation over existing risk/regwatch/approvals
data + S23-3.

**S23-11 — Verify.**
`npm run format` · `npm run ci` (prettier·eslint·tsc·vitest) · `npm run build` ·
`npx playwright test` all green. New e2e: Mission Control renders Trust Score +
forecast + priorities; Controls Center renders cards (with ownership) + filter +
matrix toggle; Governance Monitoring tab renders health groups; Audit Readiness
renders the per-framework scorecard; Trust Center renders. en/hi parity check.
Live-check the revised nav + role-based default landing.

---

## New data additions (kept deliberately tiny)

| Addition                                          | Why it's unavoidable                       | Task   |
| ------------------------------------------------- | ------------------------------------------ | ------ |
| `ControlHealthStatus` (derived, not stored)       | computed on read — **no migration**        | S23-2  |
| Trust Score + forecast formulas                   | pure functions over existing data          | S23-3  |
| `ControlOwnership { orgId, controlId, owner…, reviewer…, lastReviewedAt }` | only stored model this sprint — accountability has nowhere else to live | S23-12 |
| `ReadinessSnapshot` (optional, for accurate forecast) | deferred — heuristic forecast ships first | S23-3  |
| `TrustShare` (public Trust Center)                | **deferred to Sprint 24** (internal-first) | —      |

Everything else is read-aggregation + new pages on existing models.

---

## Sequencing / dependencies

```
S23-1 ─┐
S23-2 ─┼─► S23-4 (Mission Control) ─► S23-5 (Controls) ─┬─► S23-12 (Ownership)
S23-3 ─┘                                                ├─► S23-13 (Coverage Matrix)
                                                        └─► S23-14 (Audit Readiness)
                            S23-6 (Monitoring tab)  S23-7 (Evidence)
                            S23-8 (Trust Center)    S23-9 (AI Advisor)  S23-10 (Board)
                                                                  └─► S23-11 (Verify)
```

P0 (S23-1/2/3) unblocks everything. P1 hero screens deliver the "feels like
Vanta" moment fastest — if scope must be cut, **ship S23-1, S23-2, S23-4, S23-5,
S23-11** and you already have ~80% of the perceived value (Mission Control +
Controls Center with the Trust Score KPI). Then layer S23-12/13/14 (enterprise
depth), then P2/P3/P4.

## Decisions (resolved)

1. **Governance stays top-level; Monitoring is demoted to a Governance tab.**
   Monitoring is a function, not the domain — only Vanta (a security-monitoring
   company) puts it at the top. Locked into S23-1/S23-6.
2. **Controls Center is the primary working screen** for compliance teams, via
   role-based default landing (Exec/Board/Admin → Mission Control; Compliance/
   DPO/Consultant → Controls). Locked into S23-1.
3. **Trust Score is the headline KPI** everywhere (not "Readiness %"), with a
   Readiness Forecast beneath it. Locked into S23-3/S23-4.
4. **Audit Readiness** is a new top-level module (revenue lever). S23-14.
5. **Control Ownership + Framework Coverage Matrix** added to Controls Center
   depth. S23-12 / S23-13.
6. **Trust Center → internal view first.** Public tokenized share + `TrustShare`
   model deferred to Sprint 24.
7. **Nav: full enterprise IA rename** (Mission Control / Controls / Governance /
   Audit Readiness / Trust Center / AI Advisor / Action Center / Board / Insights).
   Secondary utility nav: Admin / Billing / Account. (Training stays removed.)
8. **"AI Advisor"**, not "AI Officer" — nav reads as a capability, not a job
   title. Locked into S23-1/S23-9.
9. **My Work widget** on Controls Center (Assigned / Overdue / Review Pending)
   and **Program Health** badge (🟢/🟡/🔴) on Mission Control. Locked into
   S23-2 (queries) + S23-4 / S23-5 (UI).

---

## Sprint 24 preview — Automation & Integrations

> After Sprint 23, **do not add a 5th framework.** The next leap in value is the
> jump from _manual compliance_ → _automated compliance_ — exactly where Vanta,
> Drata and Sprinto win.

Direction (to be scoped into its own workflow when S23 lands). Integrations
prioritized in tiers — ship Tier 1 first, it covers the most common buyer stack:

- **Tier 1 — Microsoft 365 · Google Workspace · Jira.** Identity/email/file
  evidence (M365, Workspace) + remediation ticketing (Jira). Highest coverage of
  what customers already run.
- **Tier 2 — AWS · Microsoft Azure.** Cloud config evidence — auto-flip control
  status from live infra instead of manual upload.
- **Tier 3 — ServiceNow · SharePoint.** Enterprise ITSM + document evidence.

Plus, carried over from this sprint:

- **Trust Center public share** (`/trust/[shareToken]` + `TrustShare` model)
  deferred from S23-8.
- Connector framework + per-connector OAuth + a scheduled sync worker
  (manual → automated compliance — where Vanta/Drata/Sprinto win).

_Status: planning artifact only. No implementation has started — build kicks off
on explicit go-ahead._
