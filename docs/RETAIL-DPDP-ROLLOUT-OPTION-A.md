# Retail DPDP Rollout — Option A (Single Enterprise Tenant)

**Status:** Planning · **Version:** v2 (adds franchise scoring, region heat map, consent-source analytics, renewal calendar, store-manager workspace, bulk campaign)
**Type:** Customer implementation + retail-scale product enablers
**Customer profile:** Retail chain — 300+ company-owned stores, 200+ franchises
**Plan:** Enterprise (single tenant) · **Framework:** DPDP (plan-granted)
**Duration:** ~10 weeks (5 sprints × 2 weeks) · **Last updated:** 2026-06-14

> **v2 changelog (from implementation review):** added EN-5 Bulk DPA & Attestation
> Campaign, EN-6 Franchise Trust Score, EN-7 Region Compliance Heat Map, EN-8
> Consent Source Analytics, EN-9 Franchise Renewal Calendar, EN-10 Store Manager
> Workspace; added §12 Strategic positioning.

---

## 1. Goal & guardrails

Stand up a live, board-defensible DPDP programme for a multi-store, multi-franchise
retailer on the **existing product**, with franchises modelled as **processors**
(DPA + self-attestation) inside **one Enterprise tenant** — no sub-tenants, no new SKU.

Option A runs as **two tracks**:
- **Track I — Implementation (config):** stand the programme up using existing modules.
- **Track II — Retail-scale enablers (eng):** thin, high-leverage features that make
  500 entities + 300 store managers operable. Each is **confirm-first → build only the gap**.

**In scope**
- One Enterprise org; owned stores as locations/assets; franchises as processor records.
- Track II enablers EN-1…EN-10 (below), prioritised P1 (go-live critical) / P2 (fast-follow).

**Out of scope (→ Option B / Multi-entity add-on)**
- Franchises as independent fiduciaries with their own sub-tenants.
- Cross-entity portfolio rollup metered by `maxClients`.
- Any change to plan/SKU structure.

**Definition of done (programme-level)**
- HQ has a DPDP Trust Score from a real assessment with assigned control ownership.
- Every owned-store touchpoint feeds the shared rails (consent, DSR, breach), and store
  managers self-serve their own store via a restricted workspace.
- Every franchise carries a signed DPA + a fresh self-attestation and a **Franchise Trust
  Score**, all driven by a **bulk campaign** and tracked on a **renewal calendar**.
- Leadership sees a **region compliance heat map** and **consent-by-source analytics**.
- Board PDF + Audit Pack + Trust Center run on a cadence; monitoring + Reg-Watch active.

---

## 2. Reused modules (no build)

| Capability | Module / surface | Plan flag |
|---|---|---|
| Profiling → classification (SDF) | Profiling wizard | base |
| Control library, checklist, evidence, scoring | Assessment engine, Controls Center | `governance` |
| Ownership per control | Control Ownership | `governance` |
| Consent + versioned notices + withdrawal | Consent console, public consent page | `governance` |
| Data principal requests | DSR console + public intake | `governance` |
| Breach / incident (72h, CERT-In) | Incident register | `governance` |
| DPIA | DPIA register | `governance` |
| Processor DPAs | Processor/DPA register | `governance` |
| RoPA + data flow + system inventory | Governance hub | `governance` |
| AI advisor + policy generation | AI Advisor, policy generator | `ai` |
| Maker-checker | Approvals | `approvals` |
| Continuous monitoring + Reg-Watch | Monitoring, Regulatory Watch | `monitoring` |
| Board Portal + Board PDF | Board Portal | `monitoring` |
| Audit Pack (PDF/ZIP, scheduled, share link) | Audit Readiness | `governance` + `monitoring` |
| Trust Center public page | Trust Center | `branding` |
| Heat map / KPI primitives | Shared SVG primitives (HeatMap, KPICard) | — |
| Compliance calendar pattern | Calendar (reuse from SEBI calendar) | `governance` |
| Tokened public links | Public consent page / Audit Pack share | `governance` |
| Scoped/role access pattern | RBAC + engagement-scoped authorization | base |
| Evidence automation | Connectors (M365/Google/SharePoint/Jira/AWS/Azure/ServiceNow) | Enterprise (role-gated) |

---

## 3. Delivery workflow (phases)

1. **Foundation** — provision tenant, seats, SSO, feature flags, role model (incl. Store Manager).
2. **Model the estate** — System Inventory w/ scope-location (bulk import), Data Flow, RoPA.
3. **Baseline** — profiling → SDF, run assessment, assign ownership, accept action plan → Trust Score.
4. **Stand up rails** — consent/notices (+ source tagging), DSR (+ QR/location), breach, DPIA, processor DPAs.
5. **Onboard franchises** — **campaign** DPAs + attestations → score → renewal calendar → escalate.
6. **Empower the edge** — Store Manager workspace; region heat map + consent-source analytics for leadership.
7. **Automate & assure** — connectors, monitoring/Reg-Watch, Mission Control, Board PDF, Audit Pack, Trust Center.
8. **BAU handover** — runbooks, cadences, owner training.

---

## 4. Track II enablers — confirm-first, build-if-missing

> Verify each against the current build before building. **P1** = go-live critical · **P2** = high-value fast-follow.

### EN-1 — Bulk import of stores/franchises (locations + system assets) · P1 · M
- **Why:** registering 500 entities by hand blocks Waves 1–2.
- **Shape:** CSV → `SystemAsset` rows with `scopeLocation` (store/region/franchise) + entity type; idempotent on a natural key (store/franchise code).
- **Reuse:** System Inventory CRUD + `SystemAsset` scope-location (S43-1).
- **Acceptance:** 500 rows import in one pass; validation report lists rejects; re-import never duplicates.

### EN-2 — Franchise self-attestation link (no-login, tokened) · P1 · M
- **Why:** 200 franchises must attest + upload evidence without portal seats.
- **Shape:** per-franchise tokened link → short processor checklist + evidence upload → attaches to the franchise's Processor/DPA record with status + timestamp.
- **Reuse:** public-share token pattern (public consent page S27-3 / Audit Pack share S35); Processor register (S28).
- **Acceptance:** opens with no login; lands on correct record; freshness/status visible; expired links rejected.

### EN-3 — DSR receipt/app QR + per-store source tag · P1 · S
- **Why:** rights requests originate at any outlet; HQ needs the source.
- **Shape:** printable QR → existing public DSR intake; submitted request carries originating store/location.
- **Reuse:** public DSR intake (S25-2); EN-1 location vocabulary.
- **Acceptance:** QR resolves; request shows origin store; console filters DSRs by location.

### EN-4 — Region rollup base (scope-location surfacing) · P1 · S
- **Why:** prerequisite for EN-7 heat map and store/region scoping.
- **Action:** ensure scope-location aggregates on Controls/Monitoring; expose a region dimension.
- **Acceptance:** posture queryable by region; feeds EN-7 + EN-10.

### EN-5 — Bulk DPA & Attestation Campaign (campaign manager) · P1 · L
- **Why:** Mailchimp-style cohort outreach replaces 200 manual sends/follow-ups — the single biggest operational saving.
- **Shape:**
  ```
  Select cohort (e.g. 200 franchises by region/status filter)
        ↓
  Send DPA + attestation requests (EN-2 tokened links)
        ↓
  Track per-recipient status: sent · opened · submitted · overdue
        ↓
  Auto-escalate non-responders (reminder cadence → HQ flag)
  ```
- **Reuse:** EN-2 tokened links; existing notification/reminder infra; Processor register.
- **Acceptance:** create a campaign over a filtered cohort; live per-recipient status board; configurable reminder cadence; CSV export; re-runnable for new cohorts/cycles.

### EN-6 — Franchise Trust Score (in Processor Register) · P1 · M
- **Why:** lets HQ prioritise reviews by risk instead of reading 200 rows.
- **Shape:** per-franchise 0–100 composite + band from: DPA status (signed/expiring/missing), attestation freshness (fresh/stale), evidence completeness, open issues. Surfaced as a sortable **column** in the Processor Register.
  | Franchise | DPA | Attestation | Score |
  |---|---|---|---|
  | Kolkata 01 | Yes | Fresh | 91 |
  | Delhi 08 | No | Stale | 42 |
- **Reuse:** Processor/DPA register; the existing Trust Score scoring pattern (program/trust-score).
- **Acceptance:** each franchise shows score + contributing factors; sort/filter by score/band; recomputes on DPA/attestation change.

### EN-7 — Region Compliance Heat Map · P2 · M
- **Why:** leadership-grade, one-glance view of where compliance is weak.
- **Shape:** aggregate posture by region into heat tiles.
  ```
  East 89%   West 74%   North 81%   South 92%
  ```
  Drill into a region → its stores.
- **Reuse:** EN-4 region dimension; shared HeatMap primitive (S13-6).
- **Acceptance:** region %s render; click-through to store list; respects scope/role.

### EN-8 — Consent Source Analytics · P2 · M
- **Why:** retail collects consent across **POS · Mobile App · Website · Loyalty**; auditors ask "where and how did you obtain consent?"
- **Shape:** dashboard of consent volume + grant rate + trend **per source channel**, filterable by date/region; exportable.
- **Reuse:** consent ledger (S27) — requires a `source` attribute captured at collection (POS/app/web/loyalty).
- **Acceptance:** per-source volumes + grant rates shown; date/region filters; audit export.

### EN-9 — Franchise Renewal Calendar · P2 · M
- **Why:** recurring obligations slip without a calendar.
- **Shape:** calendar of **DPA renewal · attestation renewal · vendor review** with due dates, reminders, overdue flags; click → the record.
- **Reuse:** compliance-calendar pattern (SEBI calendar S40-11); Processor register dates; EN-5 reminders.
- **Acceptance:** upcoming + overdue renewals shown; reminders fire; deep-links to source records.

### EN-10 — Store Manager Workspace (restricted role + scoped views) · P1 · L
- **Why:** HQ can't own everything at 300+ stores; push action to the edge.
- **Shape:** new `STORE_MANAGER` role scoped to a single location. Sees only:
  - **My Store** (posture for their location)
  - **My DSRs** (requests originating at their store)
  - **My Evidence** (uploads they own)
  - **My Attestations** (their store's items)
  Cannot see other stores or HQ-wide data.
- **Reuse:** RBAC + scope-location; the engagement-scoped authorization pattern (S42) as the scoping precedent.
- **Acceptance:** store manager logs in → only their store's data; isolation verified (no cross-store leakage); can action assigned items; HQ rolls store activity up into region/heat-map views.

### F-1 — Tenant foundation (config) · P1 · S
- Provision Enterprise org; seats; SSO; flags `governance / ai / approvals / dpoCopilot / monitoring / sso / branding`; roles (HQ DPO, Legal, IT/Sec, Marketing/CRM, Retail Ops, Franchise Mgmt, **Store Manager**).
- **Acceptance:** org live; SSO test login; flags on; role templates incl. Store Manager.

---

## 5. Sprint breakdown

> Type = **Config** (no code) or **Eng** (Track II enablers). Est = S/M/L · Pri = P1/P2.

### Sprint 0 — Enablers & tenant foundation (Weeks 1–2)

| ID | Ticket | Type | Pri | Acceptance | Est |
|---|---|---|---|---|---|
| F-1 | Provision tenant, seats, SSO, flags, roles (incl. Store Manager) | Config | P1 | Org live; SSO ok; flags on | S |
| EN-1 | Bulk import (stores/franchises → assets + scope-location) | Eng | P1 | 500-row import; idempotent; reject report | M |
| EN-2 | Franchise self-attestation tokened link | Eng | P1 | No-login submit lands on processor record | M |
| EN-3 | DSR QR + per-store source tag | Eng | P1 | QR → intake; request shows origin store | S |
| EN-4 | Region rollup base (scope-location dimension) | Eng | P1 | Posture queryable by region | S |
| EN-5 | Bulk DPA & attestation campaign manager (build) | Eng | P1 | Cohort select + status board + reminders | L |
| EN-10 | Store Manager role + scoped views (build) | Eng | P1 | Store-scoped isolation verified | L |

**DoD:** estate importable; attestation link + DSR-QR + campaign + store-manager scoping demoable; tenant ready.

### Sprint 1 — Wave 0: HQ + pilot flagship stores (Weeks 3–4)

| ID | Ticket | Type | Pri | Acceptance | Dep |
|---|---|---|---|---|---|
| R0-1 | Import HQ + ~10 flagship stores | Config | P1 | Assets visible w/ scope-location | EN-1 |
| R0-2 | Profiling → SDF; run DPDP assessment | Config | P1 | Trust Score baseline | R0-1 |
| R0-3 | Assign Control Ownership across functions | Config | P1 | Every control owned | R0-2 |
| R0-4 | Accept Management Action Plan → tasks | Config | P1 | Remediation tasks assigned | R0-2 |
| R0-5 | Stand up Consent/Notices, DSR, Breach, DPIA, RoPA (HQ) | Config | P1 | Consoles live; public pages up | F-1 |
| R0-6 | Core vendor DPAs (payment/SMS/loyalty/cloud) | Config | P1 | Vendors tracked w/ DPA status | — |
| R0-7 | Pilot Store Manager workspace at flagships | Config | P1 | Managers see only their store | EN-10 |
| R0-8 | Drills: 1 DSR + 1 breach (72h) | Config | P1 | Both close within SLA | R0-5 |

**DoD:** programme proven end-to-end on a small footprint, incl. a store-manager and SLA drills.

### Sprint 2 — Wave 1: all owned stores (Weeks 5–6)

| ID | Ticket | Type | Pri | Acceptance | Dep |
|---|---|---|---|---|---|
| R1-1 | Bulk-load remaining 300+ stores | Config | P1 | 100% owned estate mapped | EN-1 |
| R1-2 | Roll DSR-QR to receipts/app/site | Config | P1 | Every outlet routes to intake | EN-3 |
| R1-3 | POS/app/loyalty consent + versioned notices (with source tag) | Config | P1 | Ledger receiving tagged events; re-consent works | R0-5, EN-8 |
| R1-4 | Onboard store managers at scale (role + seats) | Config | P1 | Managers self-serve their store | EN-10 |
| R1-5 | Connect connectors (M365/SharePoint/Jira/cloud) | Config | P1 | Evidence auto-advances status | F-1 |
| R1-6 | Region Compliance Heat Map for leadership | Eng | P2 | Region %s + drill-through | EN-4, EN-7 |

**DoD:** owned-store touchpoints on rails; managers self-serving; leadership sees region heat.

### Sprint 3 — Wave 2: franchise processor onboarding (Weeks 7–8)

| ID | Ticket | Type | Pri | Acceptance | Dep |
|---|---|---|---|---|---|
| R2-1 | Classify each franchise (processor vs independent) | Config | P1 | Decision recorded; independents flagged for Option B | — |
| R2-2 | **Campaign:** issue DPAs + attestations to 200 franchises | Config | P1 | Campaign sent; status board populated | EN-5, R2-1 |
| R2-3 | Track responses + auto-escalate non-responders | Config | P1 | Overdue surfaced; reminders fire | EN-5 |
| R2-4 | Franchise Trust Score live in Processor Register | Eng | P1 | Score + factors per franchise; sortable | EN-6 |
| R2-5 | Gate brand-data access on signed DPA | Config | P1 | No active DPA → no brand-data path | R2-2 |
| R2-6 | Franchise Renewal Calendar (DPA/attestation/vendor) | Eng | P2 | Upcoming + overdue renewals; reminders | EN-9 |

**DoD:** DPA coverage ≥ target (e.g. 90%) + first attestation cycle complete; franchises risk-ranked.

### Sprint 4 — Assurance & BAU handover (Weeks 9–10)

| ID | Ticket | Type | Pri | Acceptance | Dep |
|---|---|---|---|---|---|
| A-1 | Mission Control + Trust Score as HQ operating view | Config | P1 | DPO uses daily | R1-* |
| A-2 | Board Portal + Board PDF (quarterly) | Config | P1 | First board pack generated | — |
| A-3 | Audit Pack scheduled email + DPB share link | Config | P1 | Pack delivered; link tested | — |
| A-4 | Trust Center public page | Config | P1 | Customer-facing assurance live | F-1 |
| A-5 | Consent Source Analytics dashboard | Eng | P2 | Per-source volume + grant rate + export | EN-8, R1-3 |
| A-6 | Runbooks + owner/store-manager training | Config | P1 | Sign-off; cadences scheduled | all |
| A-7 | Continuous monitoring + Reg-Watch loop live | Config | P1 | Drift + regulatory acks flowing | — |

**DoD:** programme runs without implementation support; analytics + monitoring active.

---

## 6. Operational runbooks

### 6a. Franchise processor onboarding (campaign-driven)
```
Classify franchise (R2-1)
   └─ processor?  ── yes ─▶ CAMPAIGN (EN-5): send DPA + attestation to cohort
   │                              └─▶ Franchise signs DPA + submits attestation (EN-2)
   │                                     └─▶ Evidence uploaded → Franchise Trust Score (EN-6)
   │                                            └─▶ HQ reviews worst scores first
   │                                                   └─▶ Renewal Calendar (EN-9) schedules next cycle
   │                       (no DPA / stale attestation) ─▶ auto-escalate (EN-5) + brand-data gate (R2-5)
   └─ independent fiduciary ─▶ flag for Option B (out of scope)
```

### 6b. Store Manager day-to-day (EN-10)
```
Store Manager logs in (scoped to one location)
   ├─ My Store      → posture + open tasks for this store
   ├─ My DSRs       → requests originating here (act within SLA)
   ├─ My Evidence   → upload / refresh evidence they own
   └─ My Attestations → complete store-level attestations
        ↑ all rolls up into Region Heat Map (EN-7) + Mission Control for HQ
```

---

## 7. RACI

| Activity | HQ DPO | Legal | IT/Sec | Mktg/CRM | Retail/Franchise Ops | Store Mgr | Impl/CS | Eng |
|---|---|---|---|---|---|---|---|---|
| Tenant + flags (F-1) | A | C | C | I | I | I | R | C |
| Enablers EN-1…EN-10 | C | I | C | I | I | I | C | R |
| Estate import | A | I | R | I | C | I | R | I |
| Assessment + ownership | R/A | C | C | C | C | I | C | I |
| Consent/DSR/breach rails | A | C | R | R | C | C | R | I |
| Store-manager workspace | A | I | C | I | C | R | C | R |
| Franchise campaign + DPAs | C | A/R | I | I | R | I | R | C |
| Franchise score + renewals | A | C | I | I | R | I | C | R |
| Board + Audit reporting | R/A | C | I | I | I | I | C | I |

A = accountable · R = responsible · C = consulted · I = informed.

---

## 8. Exit metrics (gate each sprint)

| Metric | Source | Target |
|---|---|---|
| Trust Score (org) | Mission Control | trending up to agreed band |
| Estate coverage | System Inventory | 100% stores + franchises mapped |
| DPA coverage | Processor register | ≥ 90% franchises signed |
| Attestation freshness | Processor register | ≥ 90% attested in period |
| Franchise Trust Score (avg / % below band) | Processor register (EN-6) | avg ≥ band; tail shrinking |
| Region heat | Region heat map (EN-7) | no region below floor (e.g. 70%) |
| Consent capture by source | Consent analytics (EN-8) | all 4 channels logging w/ source |
| Renewal on-time rate | Renewal calendar (EN-9) | ≥ 95% renewed before due |
| DSR / breach SLA | DSR + Incident consoles | within statutory clock |

---

## 9. Risks & mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Manual entity entry at 500 scale | Waves 1–2 stall | EN-1 bulk import first |
| 200 manual DPA/attestation sends | Huge ops drag | EN-5 campaign manager |
| Franchise non-response | Coverage gaps | EN-5 escalation + R2-5 brand-data gate |
| HQ overloaded reviewing 200 franchises | Slow triage | EN-6 Franchise Trust Score (risk-rank) |
| HQ-owns-everything bottleneck at 300 stores | Doesn't scale | EN-10 Store Manager workspace |
| POS consent = highest-volume surface | Consent debt | Pilot hard in Wave 0; EN-8 source visibility |
| Renewals slip silently | Lapsed DPAs | EN-9 renewal calendar + reminders |
| Franchise mis-classified | Wrong legal basis | R2-1 gate before issuing DPAs |

---

## 10. Plan/config checklist (Enterprise tenant)

- [ ] Plan = `enterprise`; seats sized for store estate + store managers (> 50 → custom).
- [ ] Flags on: `governance`, `ai`, `approvals`, `dpoCopilot`, `monitoring`, `sso`, `branding`.
- [ ] DPDP plan-granted (`frameworks: ["dpdp"]`) — no separate framework purchase.
- [ ] Role `STORE_MANAGER` created with single-location scope (EN-10).
- [ ] (Optional, later) SEBI CSCRF for a finance arm → à-la-carte `FrameworkEntitlement`.
- [ ] Connectors authorized; SSO configured.

---

## 11. Out-of-scope follow-on: Option B (Multi-entity add-on)

If franchises must be **independent fiduciaries** with their own sub-tenants, raise a
separate initiative: a metered **"Enterprise Group / Multi-entity"** add-on reusing the
consultant engagement + `maxClients` machinery (relabelled "managed entities"), gated
behind a new `managedEntities` plan flag. Not required for Option A.

---

## 12. Strategic positioning

This document is itself a strategic asset: it shows GovernanceOps AI is not just software,
but **Software + Deployment Framework + Consulting Delivery Model**.

```
Most SaaS:     Software
GovernanceOps: Software  +  Deployment Framework  +  Consulting Delivery Model
```

- **Software** — the DPDP product (assessment, governance consoles, reporting).
- **Deployment Framework** — this repeatable, sprinted rollout (waves, RACI, runbooks, metrics).
- **Consulting Delivery Model** — the implementation playbook a CS/partner team executes per customer.

Practical implications:
- The rollout doc + runbooks become **reusable IP** — packaged once, sold/delivered many times.
- Track II enablers (campaign, franchise score, heat map, store-manager workspace) are
  **product moat**, not bespoke customer work — they ship to every enterprise retail customer.
- It supports a **services + license** commercial motion (Enterprise license + a fixed-fee
  "DPDP Rollout" engagement), and underpins the consultant/partner channel.
