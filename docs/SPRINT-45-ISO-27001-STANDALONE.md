# Sprint 45 — ISO/IEC 27001:2022 as a Standalone, Purchasable Framework

> **STATUS: 📋 PLANNED** — this is the build workflow. No code yet. It is the
> sequel SPRINT-40 promised: _"the entitlement engine + product catalog +
> consultant licensing are shared commercial infrastructure — ISO 27001:2022
> standalone content rides the same rails in a later sprint."_
>
> **Framework key:** `iso_27001`. This is the **base ISMS standard** and a
> **third independent product** alongside `dpdp` and `sebi_cscrf`. It is **not**
> the existing _mapped_ `iso_27701` (a privacy crosswalk scored off the DPDP
> answer set) — keep the two distinct. Per [[dpdp-sebi-independent]] the
> independent products do not share a framework; they may share **evidence**
> only.

> **Rev 2 — operational ISMS depth (this revision).** Five additions promote ISO
> from a controls-checklist to a real ISMS, because that's what ISO auditors and
> executives actually expect:
> 1. **Internal Audit Program** workspace (Plan → Schedule → Findings → CAPA →
>    Closure) — elevated out of "obligations".
> 2. **Management Review** workspace (Agenda → Inputs → Decisions → Actions →
>    Evidence) — elevated out of "obligations".
> 3. **Certification Body Register** inside `IsoCertification` (body · lead
>    auditor · audit cycle · certificate number · certificate file) — so
>    consultants manage many client certifications.
> 4. **Certification Readiness Forecast** — not just "Stage 1 ready" but a
>    timeline: _Stage 1 in 45d · Stage 2 in 90d · Certification in 120d_.
> 5. **ISO Roadmap / Project Plan** — a 9-milestone stepper on the `/iso`
>    dashboard answering "what happens next?". **The biggest missing feature.**

---

## ⚠️ Phase 0 is blocking — content + copyright (read first)

The ISO/IEC 27001:2022 and 27002:2022 **normative texts are copyrighted by
ISO/IEC** and must not be pasted verbatim. What we _may_ author:

- The **control identifiers** `A.5.1 … A.8.34` and their short, widely-published
  **control titles** (e.g. "A.5.1 Policies for information security").
- The **clause numbers** 4–10 and clause titles.
- Our **own paraphrased control intent**, implementation guidance, and the
  **evidence an auditor expects** — original wording, not the standard's text.

So Phase 0 (ISO-1) is a **content-authoring + SME-review** task exactly like the
SEBI CSCRF catalog (S40-1): produce a validated catalog JSON with codes, titles,
paraphrased intent, theme/attribute tagging, and evidence expectations. **No
catalog/seed work (ISO-5+) starts until ISO-1 is signed off.** This protects
compliance credibility _and_ respects ISO copyright.

---

## What ISO 27001:2022 actually is (so the model is right)

Unlike DPDP/SEBI (a flat list of obligations), ISO 27001 has **two pillars**, a
set of **operational ISMS routines**, and a **certification lifecycle**. The
product must model all of them or it isn't credible to a certification auditor.

### Pillar A — ISMS management-system clauses 4–10 (mandatory, non-excludable)

| Clause | Title | What it requires (paraphrased) |
| ------ | ----- | ------------------------------- |
| 4 | Context of the organization | ISMS scope, interested parties, boundaries |
| 5 | Leadership | Top-management commitment, **ISMS policy**, roles |
| 6 | Planning | **Risk assessment + risk treatment**, objectives, **SoA** |
| 7 | Support | Resources, competence, awareness, documented information |
| 8 | Operation | Operational planning, run the risk assessment + treatment |
| 9 | Performance evaluation | Monitoring/measurement, **internal audit (9.2)**, **management review (9.3)** |
| 10 | Improvement | Nonconformity + corrective action, continual improvement |

### Pillar B — Annex A controls (2022 = **93 controls in 4 themes**)

| Theme | Code range | Count |
| ----- | ---------- | ----- |
| A.5 Organizational | A.5.1 – A.5.37 | **37** |
| A.6 People | A.6.1 – A.6.8 | **8** |
| A.7 Physical | A.7.1 – A.7.14 | **14** |
| A.8 Technological | A.8.1 – A.8.34 | **34** |
| **Total** | | **93** |

2022 also added five **control attributes** for slicing: _control type_
(preventive/detective/corrective), _information security properties_ (C/I/A),
_cybersecurity concepts_ (Identify/Protect/Detect/Respond/Recover), _operational
capabilities_, and _security domains_. We capture these as tags for filtering.

### The ISO-specific artifacts that don't exist for DPDP/SEBI

1. **Statement of Applicability (SoA)** — the marquee deliverable. For every one
   of the 93 Annex A controls: **applicable Y/N**, **justification** (for
   inclusion AND for any exclusion), **implementation status**, control reference.
2. **Risk assessment → risk treatment plan** (clause 6.1.2/6.1.3) — applicability
   is **risk-driven**: identified risks select Annex A controls.
3. **Internal Audit Program** (clause 9.2) — a planned audit programme, scoped
   audits, findings, corrective action, closure. _ISO auditors expect this._
4. **Management Review** (clause 9.3) — periodic top-management review with a
   defined agenda, the 9.3 input set, decisions, actions, and minutes. _One of
   the most frequently requested ISO artifacts._
5. **Certification lifecycle** — **Stage 1** (doc/readiness review) → **Stage 2**
   (certification audit) → **3-year certificate** + **annual surveillance** →
   **recertification** at year 3, tracked against a **Certification Body**.

---

## What it delivers

| Capability | Surface |
| ---------- | ------- |
| ISO 27001 product card — à-la-carte buy / 14-day trial | `/frameworks` catalog + checkout (existing rails) |
| Per-framework entitlement (annual subscription) | `FrameworkEntitlement` + `hasFrameworkEntitlement(orgId,"iso_27001")` |
| Native Annex A catalog (93 controls, 4 themes) + clauses 4–10 | `seedIso27001Standalone()` |
| ISMS scope + applicability drivers onboarding | scope wizard + `IsoProfile` |
| **Statement of Applicability (SoA)** — marquee artifact | `/iso/soa` + `IsoSoaEntry` + CSV/PDF export |
| Risk register → risk treatment plan (risk-driven control selection) | `/iso/risks` + `IsoRiskItem` |
| ISMS clause conformance (4–10) | `/iso/assessment` clause section + `lib/iso/clauses.ts` |
| Annex A assessment + **Certification Readiness** (Stage 1 / Stage 2) score | ISO assessment template + `lib/iso/readiness.ts` |
| ⭐ **ISO Roadmap / Project Plan** — 9-milestone stepper "what's next?" | `/iso` dashboard + `lib/iso/roadmap.ts` |
| ⭐ **Certification Readiness Forecast** — days to Stage 1 / Stage 2 / Cert | `/iso` dashboard + `lib/iso/forecast.ts` |
| **ISO Workspace** — Roadmap · Forecast · Readiness · SoA · theme & clause | `/iso` distinct dashboard |
| ⭐ **Internal Audit Program** — Plan · Schedule · Findings · CAPA · Closure | `/iso/internal-audit` + `IsoAudit*` |
| ⭐ **Management Review** — Agenda · Inputs · Decisions · Actions · Evidence | `/iso/management-review` + `IsoManagementReview*` |
| **Certification lifecycle + Certification Body Register** | `/iso/certification` + `IsoCertification` |
| Obligation register + calendar — surveillance, recert, reviews, reminders | `/iso/obligations` + `/iso/calendar` + `IsoObligation` |
| Nonconformity + corrective-action (CAPA) log (internal + external findings) | shared CAPA (reuse remediation pattern) |
| ISO report + Audit Pack sections (SoA + risk treatment + audit report + MR minutes + clause status) | report export + pack CSV/PDF |
| External / certification auditor read-only access | add `iso_27001` to `AUDITABLE_FRAMEWORKS` ([[external-auditor-role]]) |

---

## Architecture — reuse the rails, add ISO-only models

**Standalone** = ISO controls are their **own catalog entries** (`ISO-A.5.1` …)
registered in the shared `Framework` / `UniversalControl` / `FrameworkMapping`
infra, so the assessment engine, Controls Center, Evidence Hub, Audit Pack and
the external-auditor portal all work for free. **Already-built, reuse as-is:**

- **Entitlement engine + product catalog + consultant licensing** (S40-2/3/4) —
  `hasFrameworkEntitlement` ([src/lib/entitlements.ts](../src/lib/entitlements.ts)),
  `FrameworkEntitlement`, `ConsultantLicense`, Razorpay annual-subscription
  checkout + webhook fulfilment. ISO just adds a catalog entry + a key.
- **Assessment engine**, **Controls Center**, **Evidence Hub**, **Audit Pack**
  (CSV/PDF/ZIP + scheduled delivery), connectors + Data Store / Personnel
  auto-evidence, plan/role gating, and the **Readiness Forecast** lib (S23-3 —
  adapt for the ISO forecast) and the **JourneyStepper** primitive (reuse for the
  ISO Roadmap).
- **External auditor role** ([[external-auditor-role]]) — adding `iso_27001` to
  `AUDITABLE_FRAMEWORKS` gives certification auditors the read-only portal.
- **Framework catalog wiring** — [src/lib/framework-catalog.ts](../src/lib/framework-catalog.ts)
  (`FRAMEWORK_PRODUCTS`, `frameworkWorkspacePath`) and the framework switcher.

### New models (`prisma db push`)

```prisma
// Org's ISMS scope + applicability drivers (the inputs that justify the SoA).
model IsoProfile {
  id           String   @id @default(cuid())
  orgId        String   @unique
  scope        String   @db.Text          // ISMS scope statement
  context      Json                        // interested parties, boundaries, exclusions
  riskMethod   String?                     // risk methodology summary
  classifiedAt DateTime @default(now())
}

// Statement of Applicability — one row per Annex A control. The marquee artifact.
model IsoSoaEntry {
  id            String  @id @default(cuid())
  orgId         String
  controlCode   String                      // "A.5.1" … "A.8.34"
  applicable    Boolean @default(true)
  justification String  @db.Text            // for inclusion AND exclusion (required)
  status        String  @default("planned") // planned | in_progress | implemented | not_applicable
  updatedAt     DateTime @updatedAt
  @@unique([orgId, controlCode])
  @@index([orgId])
}

// Risk register → treatment (clause 6.1). Drives which Annex A controls apply.
model IsoRiskItem {
  id           String  @id @default(cuid())
  orgId        String
  title        String
  asset        String?
  likelihood   Int                          // 1..5
  impact       Int                          // 1..5
  treatment    String  @default("mitigate") // mitigate | accept | transfer | avoid
  controlCodes String[]                      // Annex A controls selected to treat it
  ownerRole    String?
  status       String  @default("open")     // open | treated | accepted | closed
  reviewDate   DateTime?
  @@index([orgId])
}

// ── Internal Audit Program (clause 9.2) ──────────────────────────────
// The annual programme; each cycle has one or more scoped audits.
model IsoAuditProgram {
  id        String   @id @default(cuid())
  orgId     String
  year      Int
  objective String   @db.Text
  createdAt DateTime @default(now())
  audits    IsoAudit[]
  @@index([orgId])
}

// A single internal audit: Plan → Schedule → Fieldwork → Findings → Closure.
model IsoAudit {
  id            String   @id @default(cuid())
  orgId         String
  programId     String
  program       IsoAuditProgram @relation(fields: [programId], references: [id], onDelete: Cascade)
  title         String
  scope         String   @db.Text           // clauses / Annex A controls / units in scope
  criteria      String?                      // audit criteria
  auditorName   String?                      // internal auditor (impartial to area)
  scheduledDate DateTime?
  status        String   @default("planned") // planned | scheduled | fieldwork | reporting | closed
  reportUrl     String?                       // audit report file (auth tenant-scoped route)
  closedAt      DateTime?
  findings      IsoAuditFinding[]
  @@index([orgId])
}

// Audit findings → corrective action (CAPA) → closure.
model IsoAuditFinding {
  id          String   @id @default(cuid())
  auditId     String
  audit       IsoAudit @relation(fields: [auditId], references: [id], onDelete: Cascade)
  controlCode String?                        // Annex A / clause reference
  type        String   @default("minor")    // major | minor | observation | opportunity
  description String   @db.Text
  // CAPA fields (corrective action):
  correction  String?  @db.Text             // immediate correction
  rootCause   String?  @db.Text
  action      String?  @db.Text             // corrective action
  ownerRole   String?
  dueDate     DateTime?
  status      String   @default("open")     // open | in_progress | verified | closed
  verifiedAt  DateTime?
  @@index([auditId])
}

// ── Management Review (clause 9.3) ───────────────────────────────────
model IsoManagementReview {
  id        String   @id @default(cuid())
  orgId     String
  heldOn    DateTime
  attendees String   @db.Text               // names/roles present
  inputs    Json                             // the 9.3 input checklist (see below)
  minutesUrl String?                          // minutes file (auth tenant-scoped route)
  createdAt DateTime @default(now())
  items     IsoReviewItem[]
  @@index([orgId])
}

// Decisions + actions arising from a management review.
model IsoReviewItem {
  id        String   @id @default(cuid())
  reviewId  String
  review    IsoManagementReview @relation(fields: [reviewId], references: [id], onDelete: Cascade)
  kind      String                           // decision | action
  text      String   @db.Text
  ownerRole String?
  dueDate   DateTime?
  status    String   @default("open")        // open | in_progress | done
  @@index([reviewId])
}

// Recurring statutory obligations: surveillance, recert, risk review, etc.
model IsoObligation {
  id          String   @id @default(cuid())
  orgId       String
  type        String                          // surveillance | recertification | risk_review | internal_audit_due | mgmt_review_due
  title       String
  ownerRole   String?
  dueDate     DateTime
  cadence     String                          // annual | triennial | adhoc
  status      String   @default("upcoming")  // upcoming | due | overdue | completed
  completedAt DateTime?
  @@index([orgId])
}

// Certification lifecycle + Certification Body Register.
model IsoCertification {
  id             String   @id @default(cuid())
  orgId          String   @unique
  stage          String   @default("preparation") // preparation | stage1 | stage2 | certified | surveillance | recertification
  // ── Certification Body Register ──
  certBody       String?                        // certification body (CB) name
  leadAuditor    String?                        // CB lead auditor
  auditCycle     String?                        // e.g. "2026–2029 (3-yr)"
  certNumber     String?                        // certificate number
  certificateUrl String?                        // certificate file (auth tenant-scoped route)
  certifiedAt    DateTime?
  expiresAt      DateTime?                      // 3-year certificate
  nextAuditDate  DateTime?
  updatedAt      DateTime @updatedAt
}
```

> - **Clause conformance** (4–10) is modelled as native catalog controls
>   (`ISO-CL.4` … `ISO-CL.10` with sub-requirements) answered through the same
>   assessment engine — no separate model.
> - **CAPA is shared**: internal-audit findings carry CAPA inline (above);
>   external-auditor findings ([[external-auditor-role]] `AuditFinding`) and any
>   nonconformities surface in one CAPA view (reuse the remediation/task pattern,
>   framework-tagged).
> - **ISO Roadmap is derived** (no model) — `lib/iso/roadmap.ts` computes the 9
>   milestone states from existing data (profile, risks, SoA, control status,
>   latest internal audit, latest management review, certification stage).
> - **Uploaded files** (audit report, MR minutes, certificate) are served only
>   via **authenticated, tenant-scoped routes** — never public URLs.

### Pure libs (unit-tested, no DB/auth imports — mirror `lib/sebi/*`)

- `lib/iso/soa.ts` — SoA completeness %, exclusion-justification validation, per-
  theme rollup.
- `lib/iso/readiness.ts` — **Certification Readiness**: weighted across clause
  conformance + Annex A implementation + SoA completeness → **Stage 1 / Stage 2
  readiness bands**.
- `lib/iso/forecast.ts` — **Certification Readiness Forecast**: remaining work ×
  effort/velocity → projected **days to Stage 1, Stage 2, Certification** (adapt
  the S23-3 Readiness Forecast lib).
- `lib/iso/roadmap.ts` — derive the **9-milestone ISO Roadmap** (done/current/
  todo) from org state.
- `lib/iso/risk.ts` — likelihood × impact → rating; risk → treatment → control-
  selection coverage.
- `lib/iso/audit.ts` — internal-audit + CAPA status rollup (open/overdue/closed,
  major vs minor).
- `lib/iso/review.ts` — management-review completeness (all 9.3 inputs covered?)
  + open action rollup.
- `lib/iso/obligations.ts` — due/overdue/upcoming for register + calendar.
- `lib/iso/clauses.ts` — clause-4–10 conformance rollup.

### Management-review 9.3 input checklist (the `inputs` JSON)

Status of prior-review actions · changes in external/internal issues · feedback
on infosec performance (nonconformities & CAPA, monitoring/measurement results,
audit results, objective fulfilment) · feedback from interested parties · results
of risk assessment + risk-treatment status · opportunities for continual
improvement. Outputs → decisions on improvement + ISMS changes (the `items`).

### ISO Roadmap — the 9 milestones (dashboard stepper)

`Scope → Risk Assessment → SoA → Control Implementation → Internal Audit →
Management Review → Stage 1 → Stage 2 → Certification`, each derived:

| Milestone | "Done" when |
| --------- | ----------- |
| Scope | `IsoProfile` exists with a scope statement |
| Risk Assessment | ≥1 `IsoRiskItem` with treatment decided |
| SoA | every applicable Annex A control has a justification (SoA complete) |
| Control Implementation | implemented-share ≥ threshold (e.g. 90%) |
| Internal Audit | ≥1 `IsoAudit` closed this cycle |
| Management Review | ≥1 `IsoManagementReview` held this cycle |
| Stage 1 | certification stage ≥ `stage1` |
| Stage 2 | certification stage ≥ `stage2` |
| Certification | stage = `certified` |

---

## End-to-end user workflow (the experience)

1. **Discover** — Product Catalog shows the **ISO/IEC 27001:2022** card (93 Annex
   A controls + clauses 4–10, ~120-day readiness, ₹/year, 14-day trial).
2. **Purchase / trial** — Razorpay annual subscription → webhook grants
   `FrameworkEntitlement(iso_27001)`. _Consultant path:_ assign to a client org,
   consuming a seat.
3. **Open `/iso`** — the **ISO Roadmap** stepper shows exactly what's next; the
   **Readiness Forecast** shows _Stage 1 in 45d · Stage 2 in 90d · Cert in 120d_.
4. **Define scope** — `/iso/scope` wizard → `IsoProfile`.
5. **Assess risk** — `/iso/risks`: risk register; each risk's treatment selects
   Annex A controls (drives applicability).
6. **SoA** — `/iso/soa`: per-control applicable + justification + status; risk
   treatment pre-fills applicability. The spine.
7. **Assess controls + clauses** — `/iso/assessment`: Annex A (4 themes) +
   clauses 4–10; attach evidence; connectors + registers auto-feed; shared
   evidence auto-fills from DPDP/SEBI (shared evidence, never shared framework).
8. **Internal Audit** — `/iso/internal-audit`: build the audit programme, schedule
   audits, log findings, drive CAPA to closure.
9. **Management Review** — `/iso/management-review`: agenda, the 9.3 inputs (auto-
   populated from audit results, CAPA, monitoring, risk status), decisions,
   actions, minutes.
10. **Certify** — `/iso/certification`: track Stage 1 → Stage 2 → certificate
    against the **Certification Body Register** (body · lead auditor · cycle ·
    number · certificate file); surveillance + recert scheduled in `/iso/calendar`.
11. **Audit & report** — ISO report + Audit Pack (SoA, risk-treatment plan,
    internal-audit report, MR minutes, clause + theme status). Invite the CB as an
    **external auditor** (read-only portal + findings).
12. **Lifecycle** — annual renewal/expiry; ISO surfaces lock on expiry, data
    retained; consultant seat returns on revoke.

---

## Phases & tasks

### Phase 0 — Content (blocking)
- **ISO-1 — Author the ISO 27001:2022 catalog.** `prisma/seed-data/iso-27001-catalog.ts`:
  93 Annex A controls (code, title, theme, attribute tags, paraphrased intent,
  evidence) + clauses 4–10 sub-requirements. **Paraphrased, not verbatim** (ISO
  copyright). SME review + a content test asserting 93/4-theme + clause counts.

### Phase 1 — Catalog wiring (rides existing entitlement rails)
- **ISO-2 — Register the product.** Add `iso_27001` to `FRAMEWORK_PRODUCTS` +
  `frameworkWorkspacePath` → `/iso`; framework switcher + en/hi i18n. _No new
  entitlement code._

### Phase 2 — Standalone catalog seed
- **ISO-3 — `seedIso27001Standalone()`.** Native `ISO-*` controls (Annex A +
  clauses) with questions + 4-theme grouping; idempotent; wired into seed.
  Optional `FrameworkMapping` to DPDP/SEBI for **shared-evidence** only.

### Phase 3 — Scope + risk
- **ISO-4 — ISMS scope wizard + `IsoProfile`** (`/iso/scope`, `/api/iso/profile`).
- **ISO-5 — Risk register + treatment** (`/iso/risks`, `IsoRiskItem`,
  `lib/iso/risk.ts` + tests); treatment selects Annex A controls.

### Phase 4 — Statement of Applicability (marquee)
- **ISO-6 — SoA model + screen** (`IsoSoaEntry`, `/iso/soa`, `/api/iso/soa`):
  applicable + justification + status; risk treatment pre-fills; `lib/iso/soa.ts`
  completeness + exclusion validation (+ tests); SoA CSV/PDF export.

### Phase 5 — Assessment, Readiness + Forecast
- **ISO-7 — ISO assessment template + clause conformance.** Annex A (4 themes) +
  clauses 4–10 through the engine; `lib/iso/clauses.ts` (+ tests).
- **ISO-8 — Certification Readiness + Forecast.** `lib/iso/readiness.ts`
  (Stage 1 / Stage 2 bands) **and** `lib/iso/forecast.ts` (days-to Stage 1 /
  Stage 2 / Certification from remaining work × velocity) (+ tests).

### Phase 6 — ISO Workspace (Roadmap + Forecast hero)
- **ISO-9 — `/iso` dashboard.** **ISO Roadmap** 9-milestone stepper
  (`lib/iso/roadmap.ts` + tests, reuse `JourneyStepper`) + **Certification
  Readiness Forecast** timeline as the hero; then Readiness · SoA completeness ·
  theme readiness (4) · clause conformance (4–10) · risk-treatment status.
  Distinct surface + `WorkspaceShell` ISO nav group (en/hi).

### Phase 7 — Operational ISMS modules
- **ISO-10 — Internal Audit Program** (`/iso/internal-audit`, `IsoAuditProgram` /
  `IsoAudit` / `IsoAuditFinding`, `/api/iso/audit*`, `lib/iso/audit.ts` + tests):
  **Plan → Schedule → Findings → CAPA → Closure**; audit report upload (auth
  route); findings drive CAPA to verified/closed.
- **ISO-11 — Management Review** (`/iso/management-review`, `IsoManagementReview` /
  `IsoReviewItem`, `/api/iso/review*`, `lib/iso/review.ts` + tests): **Agenda →
  Inputs (9.3 checklist, auto-populated) → Decisions → Actions → Evidence
  (minutes upload)**.
- **ISO-12 — Obligation register + calendar** (`/iso/obligations`,
  `/iso/calendar`, `IsoObligation`, `lib/iso/obligations.ts` + tests):
  surveillance, recertification, risk review, internal-audit-due,
  mgmt-review-due, with reminders (reuse scheduled-pack/notification pattern).
- **ISO-13 — CAPA / nonconformity log.** One view over internal-audit findings +
  external-auditor findings + nonconformities (reuse remediation/task pattern,
  framework-tagged).

### Phase 8 — Certification, reporting, auditor access, gating, verify
- **ISO-14 — Certification lifecycle + Certification Body Register**
  (`/iso/certification`, `IsoCertification`, `/api/iso/certification`): Stage 1 →
  Stage 2 → certified → surveillance → recert; CB · lead auditor · audit cycle ·
  certificate number · **certificate file** (auth tenant-scoped route).
- **ISO-15 — ISO report + Audit Pack sections.** SoA export, risk-treatment plan,
  internal-audit report, management-review minutes, clause + theme status,
  registers; submission-cadence reminders.
- **ISO-16 — External/certification auditor.** Add `iso_27001` to
  `AUDITABLE_FRAMEWORKS` ([[external-auditor-role]]).
- **ISO-17 — Entitlement gating sweep.** `hasFrameworkEntitlement(orgId,
  "iso_27001")` on **every** ISO page + API + nav + switcher + Audit Pack filter
  + consultant assignment.
- **ISO-18 — Verify.** `tsc` · `eslint` · `prettier` · `vitest` (soa / readiness /
  forecast / roadmap / risk / audit / review / obligations / clauses) · `build` ·
  `playwright` (buy/trial → scope → risk → SoA → assess → roadmap/forecast →
  internal audit + CAPA → management review → certification → report; consultant
  assign → unlock; auditor read-only). Reseed (93 Annex A + clauses). en/hi.
  Confirm an unpurchased `iso_27001` never leaks.

---

## Sequencing

```
ISO-1 (content, blocking) ─────────────────────────────────────────────────────────┐
ISO-2 (catalog wiring) ── rides existing entitlement/checkout rails                  │
ISO-3 (seed) ─► ISO-4 (scope) ─► ISO-5 (risk) ─► ISO-6 (SoA) ─► ISO-7 (assess+clauses)
                                                  └► ISO-8 (readiness+forecast) ─► ISO-9 (workspace: Roadmap+Forecast)
                                  ISO-10 (internal audit + CAPA) ─┐
                                  ISO-11 (management review)      ├─► ISO-13 (CAPA log)
                                  ISO-12 (obligations + calendar) ─┘
                                  ISO-14 (certification + CB register)
                                                          ISO-15 (report) ─► ISO-16 ─► ISO-17 ─► ISO-18 (verify)
(ISO-1 blocks ISO-3+; ISO-2 runs in parallel with content authoring)
```

---

## Open decisions — confirm before building

1. **SoA storage.** _Recommended:_ dedicated `IsoSoaEntry`. **Confirm.**
2. **Risk register.** _Recommended:_ new `IsoRiskItem`. **Confirm.**
3. **Workspace path.** _Recommended:_ dedicated `/iso`. **Confirm.**
4. **Annex A content depth & copyright.** Paraphrased intent + codes/titles only;
   SME review in-scope or follow-up? **Confirm.**
5. **CAPA model.** _Recommended:_ inline CAPA on `IsoAuditFinding` + a unified
   CAPA view that also pulls external-auditor findings (reuse remediation), rather
   than a separate `IsoCapa` model. **Confirm.**
6. **Control attributes (2022).** Capture the 5 attribute sets now or defer. **Confirm.**
7. **Forecast basis.** _Recommended:_ remaining-work × configurable analyst
   velocity (reuse S23-3 forecast lib) with the 45/90/120-day defaults as the
   empty-state seed. **Confirm.**
8. **Pricing/trial.** Default: annual subscription + 14-day trial, à la carte
   (DPDP stays plan-based). **Confirm price.**

---

## Relationship to existing frameworks (don't re-couple)

- **`iso_27001` (this, standalone)** ≠ **`iso_27701` (mapped privacy crosswalk)**.
  27001 is the base ISMS; 27701 extends it for privacy and is scored off DPDP.
  Separate keys, separate catalogs.
- Per [[dpdp-sebi-independent]]: independent products never share a framework or
  crosswalk-score each other. ISO ↔ DPDP/SEBI overlap is realised only as
  **shared evidence auto-fill**, never shared scoring.

---

## Risks

- **Content accuracy + ISO copyright (ISO-1)** — paraphrase, never paste; SME
  review for credibility. Blocks the rest.
- **Operational-module scope** — internal audit, management review, CAPA and the
  certification lifecycle are real ISO requirements with genuine workflow; model
  them as first-class (this revision), but reuse remediation / notification /
  scheduled-pack / JourneyStepper / forecast patterns rather than rebuilding.
- **Gating sweep (ISO-17)** — miss one reference and ISO leaks unpurchased or
  stays locked; enumerate every `iso_27001` reference and e2e buy/assign → unlock.
- Everything else **reuses** the entitlement engine, product catalog, consultant
  licensing, assessment engine, Controls Center, Evidence Hub, Audit Pack,
  scheduled delivery, forecast lib, JourneyStepper, and the external-auditor portal.

_Status: **planned** (rev 2 — operational ISMS depth added). Next step on
approval: ISO-1 (author the Annex A + clause catalog) in parallel with ISO-2
(catalog wiring on the shared rails)._
