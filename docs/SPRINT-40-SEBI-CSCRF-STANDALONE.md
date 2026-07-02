# Sprint 40 — SEBI CSCRF as a Standalone, Purchasable Framework

> **STATUS: ✅ COMPLETE** (S40-1 … S40-15). Verified green: `npm run ci`
> (323 unit tests), `npm run build`, and `npx playwright test` (47 e2e), plus a
> full reseed (90 native CSCRF standards seeded) and live smoke of the
> profile → assess → CCI → obligation → calendar → report flow.
>
> **Source of truth for the catalog:** the CSCRF standard codes were transcribed
> from the "Standards prescribed by SEBI CSCRF" column of the Cyber Audit TOR
> (Annexure G, NSE circular INSP74021), implementing SEBI/HO/ITD-1/
> ITD_CSC_EXT/P/CIR/2024/113 (Aug 20, 2024). Where the official annexures were
> not in that source — the **per-RE-category applicability matrix** and the
> **CCI Annexure-K weights** — the platform uses a transparent, documented
> heuristic (criticality-tiered by `riskWeight`), clearly flagged in-code and
> in-UI as indicative pending confirmation against the official annexures.
>
> **What shipped:**
> - **S40-1** `prisma/seed-data/sebi-cscrf-catalog.ts` — 90 CSCRF standards across 7 functions (GV/ID/PR/DE/RS/RC/EV).
> - **S40-5** `seedSebiCscrfStandalone()` — native `SEBI-*` controls + questions + mappings (idempotent, wired into seed).
> - **S40-6** `SebiProfile` model + `lib/sebi/profile.ts` graded scoping + `/sebi/profile` wizard (`/api/sebi/profile`).
> - **S40-7** `lib/sebi/assessment.ts` (`createSebiAssessment` / readiness) + `/api/sebi/assessment`.
> - **S40-8** `lib/sebi/cci.ts` — criticality-weighted Cyber Capability Index + maturity bands; `getSebiCci`.
> - **S40-9** `/sebi` workspace dashboard (CCI · readiness · per-function) + sidebar nav (en/hi).
> - **S40-10** `lib/sebi/obligations.ts` (17 obligations) + `SebiObligationRecord` + `/sebi/obligations` + `/api/sebi/obligations`.
> - **S40-11** `lib/sebi/calendar.ts` + `/sebi/calendar` (12-month projection).
> - **S40-12** `lib/sebi/incident.ts` — 6h CERT-In clock + phases + evidence types; `/sebi/incident-timeline`.
> - **S40-13** SEBI register CSVs in the Audit Pack + `/api/sebi/report` summary export.
> - **S40-14** entitlement-gating sweep across all SEBI pages + APIs.
>
> Every SEBI surface is gated by `hasFrameworkEntitlement(orgId, "sebi_cscrf")`.

> **Thesis:** today SEBI CSCRF exists only as a shallow **crosswalk** scored off
> the DPDP answer set and gated by plan tier (Sprint 21). This sprint turns it
> into a **standalone product**: its own full control catalog, its own
> entity-category–graded assessment, its own CCI scoring, a distinct **SEBI
> Workspace**, an **Obligation Register + Compliance Calendar**, and SEBI/CERT-In
> reporting — sold **à la carte** through a **Framework Product Catalog**, with a
> formal **Consultant Licensing** model. An org that buys only SEBI CSCRF gets a
> complete, credible CSCRF program with no DPDP dependency.

**Builds on:** the framework infra (`UniversalControl` + `Framework` +
`FrameworkMapping`, `seedSebiCscrf`), the assessment engine, Controls Center,
Evidence Hub, Incident register (72h clock — reused for CERT-In timelines),
Audit Pack (CSV + PDF), Razorpay checkout + webhook fulfilment, plan-gating
(`hasPlanFeature`), the consultant **engagements** model, and the S39 Data Store
/ Personnel registers (auto-evidence).

---

## ⚠️ Blocking input (read first)

"Full coverage" is a **content + legal authoring task**, not engineering. The
control catalog (~420 controls, _example_), per-RE-category applicability,
reporting timelines/cadences, and the **Cyber Capability Index (CCI)** weights
must be transcribed **verbatim from the official SEBI CSCRF circular (Aug 2024,
as amended)** and reviewed by someone who knows CSCRF. Engineering cannot invent
these. **Phase 0 gates the rest.**

---

## What it delivers

| Capability | Surface |
| ---------- | ------- |
| **Framework Product Catalog** — rich product cards, à-la-carte buy | `/frameworks` catalog + checkout |
| Per-framework entitlement (annual subscription, not plan-tier) | `FrameworkEntitlement` + `hasFrameworkEntitlement` |
| **Consultant Licensing** — bundled client seats / per-framework seats | `ConsultantLicense` + assign-to-client |
| SEBI standalone control catalog (Standards + Guidelines, 6 functions) | `seedSebiCscrfStandalone()` |
| RE entity-category onboarding → graded scoping | classification wizard + `applicable` per category |
| SEBI assessment + readiness + **CCI** scoring | SEBI assessment template + `lib/sebi/cci.ts` |
| **SEBI Workspace** — SEBI Trust Score · CCI · Function Readiness | `/sebi` distinct dashboard |
| **Obligation Register** — VAPT · Cyber Audit · CART · CERT-In · reviews | `/sebi/obligations` |
| **Compliance Calendar** — due-date view + reminders | `/sebi/calendar` |
| SEBI/CERT-In incident reporting timelines | Incident module timeline profile |
| SEBI compliance / cyber-audit report + Audit Pack sections | report export + pack CSV/PDF |

---

## Framework Product Catalog (Change 1)

Replaces a bare "marketplace". Every framework is a **product** with conversion-
oriented metadata (stored as framework catalog config, authored per framework):

- **Description**
- **Who must comply** (e.g. SEBI: Stock Brokers · Depositories · MIIs · AMCs)
- **Controls count** (e.g. _420_)
- **Estimated effort** (analyst-days)
- **Readiness timeline** (e.g. _120 days_)
- **Price** (₹/year)
- **Trial** (14-day)

> Card example — **SEBI CSCRF**: _For Stock Brokers · Depositories · MIIs · 420
> controls · ~120 day readiness · ₹XX,XXX/year · 14-day trial._

---

## Consultant Licensing (Change 2)

Formalised (not just "assign an entitlement"). A consulting firm buys a
**Consultant License** that includes capacity to deliver a framework to multiple
client orgs:

- **Bundled model:** _Consultant License — 10 clients included_ (per framework).
- **Seat model:** _Per-framework seats_ — consume a seat when assigning the
  framework to a client org; top up as needed.
- Assignment grants the client org a `FrameworkEntitlement(source: "consultant")`;
  revoking returns the seat. Ties into the existing engagements model + audit.

This is a distinct, high-margin revenue line alongside direct org purchase.

---

## End-to-end user workflow (the experience)

1. **Discover** — Framework **Product Catalog** shows the SEBI CSCRF product card
   (who-must-comply, 420 controls, ~120-day readiness, ₹/year, trial).
2. **Purchase** — Razorpay **annual subscription** (or start 14-day trial) →
   webhook grants a `FrameworkEntitlement` (no plan tier).
   _Consultant path:_ firm holds a Consultant License → assigns SEBI to a client
   org, consuming a seat.
3. **Classify** — RE-category wizard (RE type + thresholds) →
   MII · Qualified · Mid-size · Small-size · Self-certification → applicable set.
4. **Assess** — SEBI assessment scoped to category; controls grouped under
   **Govern · Identify · Protect · Detect · Respond · Recover**.
5. **Applicability** — per-control applicable? + justification (SoA equivalent).
6. **Answer + evidence** — answer controls; attach evidence; connectors + Data
   Stores / Personnel registers feed evidence automatically; **shared control
   evidence** auto-fills where the org also owns DPDP (never a shared framework).
7. **SEBI Workspace** — distinct dashboard: **SEBI Trust Score · CCI Score ·
   Function Readiness** (the six functions) — not generic DPDP screens.
8. **Operate** — **Obligation Register** (VAPT, Cyber Audit, CART, CERT-In
   reporting, quarterly reviews, CCI updates) + **Compliance Calendar** with
   reminders; Incident register on the **CERT-In timeline profile**.
9. **Audit & report** — SEBI compliance / cyber-audit report + SEBI Audit Pack
   (CCI + SoA + function status + obligations + registers); submission cadence.
10. **Lifecycle** — annual renewal / expiry; SEBI surfaces lock on expiry, data
    retained; consultant seat returns on revoke.

---

## Architecture

- **Standalone** = SEBI controls are their **own catalog entries** (own codes +
  questions + scoring), registered in the same `Framework` infra so engine /
  Controls Center / Evidence / Audit Pack reuse.
- **Entitlement engine** is framework-agnostic — once built, ISO 27001, RBI,
  ISO 27701, DPDP become sellable products too.
- **Models** (`prisma db push`):
  - `FrameworkEntitlement { id, orgId, frameworkKey, source("purchase"|"plan"|"trial"|"consultant"), status, expiresAt?, createdAt }` (`@@unique([orgId, frameworkKey])`).
  - `ConsultantLicense { id, consultantUserId, frameworkKey, seatsTotal, seatsUsed, createdAt }`.
  - `SebiProfile { id, orgId @unique, reType, category, thresholds Json, classifiedAt }`.
  - `SebiObligation { id, orgId, type, title, owner?, dueDate, cadence, status, completedAt?, evidenceId? }`.
  - CCI snapshot on the assessment (computed) or `SebiCciResult`.
- **Gating** — `hasFrameworkEntitlement(orgId, key)` replaces the plan-tier check
  **everywhere SEBI is referenced**.
- **Pure libs** (unit-tested): `lib/sebi/category.ts` (thresholds → category →
  applicable keys), `lib/sebi/cci.ts` (weighted CCI + bands), `lib/sebi/obligations.ts`
  (due/overdue/upcoming derivation for register + calendar), `lib/billing/entitlement.ts`.

---

## Phases & tasks

### Phase 0 — Content (blocking)
**S40-1 — Author the CSCRF catalog.** Transcribe the SEBI CSCRF circular: every
Standard/Guideline, its function, applicability per RE category, mandatory
artifacts (SOC/M-SOC, VAPT, cyber audit/CART, SBOM, ISO 27001 where required),
reporting timelines, obligation cadences, and CCI weights. Validated JSON + SME
sign-off. **No coverage work starts until signed off.**

### Phase 1 — Entitlement, Product Catalog & Consultant Licensing (shared)
**S40-2 — Entitlement model + gating lib.** `FrameworkEntitlement` (`db push`);
`hasFrameworkEntitlement` + pure status helper + tests.
**S40-3 — Framework Product Catalog + checkout.** Catalog page with rich product
cards (description · who-must-comply · controls · effort · timeline · price ·
trial); per-framework **annual-subscription** Razorpay order + webhook fulfilment
→ grant entitlement (idempotent, audited).
**S40-4 — Consultant Licensing.** `ConsultantLicense` (bundled seats / per-
framework seats); assign SEBI to a client org (consume seat → client entitlement,
`source:"consultant"`), revoke (return seat); engagements + audit integration.

### Phase 2 — SEBI standalone catalog
**S40-5 — `seedSebiCscrfStandalone()`.** SEBI controls as own entries (codes,
questions, 6-function grouping, Standard vs Guideline) from S40-1; idempotent.

### Phase 3 — Entity categorisation + graded scoping
**S40-6 — RE-category wizard + `SebiProfile`.** Capture RE type + thresholds →
derive category; `lib/sebi/category.ts` maps category → applicable keys (pure +
tests); self-declared with **admin override**; drives the `applicable` flag.

### Phase 4 — SEBI assessment + CCI
**S40-7 — SEBI assessment template + readiness.** Category-scoped assessment,
grouped by the six functions; readiness via the existing engine.
**S40-8 — Cyber Capability Index (CCI).** `lib/sebi/cci.ts` weighted scoring +
maturity bands (pure + tests).

### Phase 5 — SEBI Workspace (Change 3)
**S40-9 — SEBI Workspace dashboard (`/sebi`).** Distinct surface: **SEBI Trust
Score**, **CCI Score**, and **Function Readiness** tiles for Govern · Identify ·
Protect · Detect · Respond · Recover — deliberately not the DPDP layout.

### Phase 6 — Operational layer (Change 4 + biggest-missing-feature)
**S40-10 — SEBI Obligation Register (`/sebi/obligations`).** `SebiObligation`
CRUD; columns **Obligation · Owner · Due date · Status**; seeded obligation types
(VAPT, Cyber Audit, CART review, CERT-In reporting, quarterly reviews, CCI
updates); `lib/sebi/obligations.ts` derives due/overdue/upcoming (pure + tests).
**S40-11 — Compliance Calendar (`/sebi/calendar`).** Calendar view over
obligations + reminders (reuse the scheduled-pack/notification pattern).
**S40-12 — CERT-In incident profile + evidence types.** SEBI/CERT-In timeline
profile on the Incident register (parameterise the 72h clock); SOC/M-SOC/VAPT/
SBOM evidence types.

### Phase 7 — Reporting & Audit Pack
**S40-13 — SEBI report + Audit Pack sections.** SEBI compliance / cyber-audit
report export; Audit Pack SEBI sections (CCI, SoA, function-wise status,
obligation register, data-store/personnel registers); submission-cadence
reminders.

### Phase 8 — Gating sweep + verify
**S40-14 — Entitlement gating sweep.** Switch SEBI to `hasFrameworkEntitlement`
in **every** reference: product catalog, assessment wizard, framework switcher,
scoring scope, Audit Pack filter, SEBI Workspace/nav, consultant assignment.
**S40-15 — Verify Sprint 40.** `format` · `ci` (category + CCI + obligations +
entitlement unit tests) · `build` · `playwright --workers=1` (buy/trial →
entitlement → classify → assess → CCI → obligations → report; consultant assign →
client unlock) · live-check · en/hi. Confirm an unpurchased framework never leaks
and a purchased/assigned one unlocks end-to-end.

---

## Sequencing

```
S40-1 (content) ─┐
S40-2 ─► S40-3 (catalog+checkout) ─► S40-4 (consultant) ───────────────────────┐
S40-5 (catalog) ─► S40-6 (grading) ─► S40-7 ─► S40-8 (CCI) ─► S40-9 (workspace) ─┤
                                              S40-10 ─► S40-11 (calendar)         │
                                              S40-12 (CERT-In) ─► S40-13 (report) ┤
                                                                  └► S40-14 ─► S40-15 (verify)
(S40-1 blocks S40-5+; S40-2/3/4 run in parallel with content authoring)
```

---

## Open decisions — LOCKED

1. **Pricing — ✅ LOCKED.** **Annual subscription only** + **14-day trial**.
   _No one-time licensing._
2. **Crosswalk fate — ✅ LOCKED.** Keep the crosswalk for **shared control
   evidence** (auto-fill when the org owns both) — but **never a shared
   framework**; SEBI is fully standalone.
3. **Entity category source — ✅ LOCKED.** **Self-declared + admin override.**
4. **CCI rigor.** _Default kept:_ readiness in S40-7, CCI in S40-8 (same sprint).
5. **Consultant flow — ✅ ELEVATED to a feature** (S40-4 Consultant Licensing):
   bundled client seats / per-framework seats — distinct revenue line.
6. **Plan interplay.** _Default kept:_ DPDP stays plan-based; SEBI / ISO / RBI
   à la carte.

---

## Risks
- **Content accuracy (S40-1)** — CSCRF/CCI correctness is a compliance-credibility
  issue; require SME sign-off before publishing.
- **Gating sweep (S40-14)** — miss one reference and a framework leaks unpurchased
  or stays locked; enumerate every SEBI/framework reference and e2e buy/assign →
  unlock.
- Everything else **reuses** the engine, Controls Center, Evidence Hub, Incident
  module, Audit Pack, scheduled-delivery/notifications, and S39 registers.

_Status: **planned** (decisions 1–3 + 5 locked). The entitlement engine + product
catalog + consultant licensing (S40-2/3/4) are shared commercial infrastructure —
ISO 27001:2022 standalone content rides the same rails in a later sprint._
