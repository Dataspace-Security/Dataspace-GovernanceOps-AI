# Product Requirements Document — Dataspace GovernanceOps AI

> **Source of truth for scope:** `DATASPACE-GOVERNANCEOPS-WORKFLOW.md` (frozen).
> This PRD translates that architecture into requirements for development.
> **Version:** 1.0 · **Status:** Ready for build

---

## 1. Overview

**Product:** Dataspace GovernanceOps AI — an AI-powered, multi-framework
**Governance, Risk & Compliance (GRC)** SaaS platform. DPDP is the first framework;
ISO 27001/27701, RBI Cyber Security, RBI CSOC, SEBI CSCRF, Accessibility Audit and
Vendor Risk Management plug in via the **Universal Control Library** without redesign.

**Problem:** Indian organisations (esp. SEBI/RBI-regulated entities, brokers, NBFCs,
financial institutions) must comply with multiple overlapping frameworks. Today this
is done in spreadsheets and consultant-led manual audits — slow, repetitive, and
hard to keep current.

**Solution:** A single platform to **assess → identify gaps → plan → remediate →
train → re-assess**, across many frameworks from one answer set, with AI assistance
and audit-ready outputs.

**Primary buyer:** Compliance/Risk leaders (CISO, DPO, CRO) and consulting firms
(Dataspace's own delivery teams) serving regulated clients.

---

## 2. Goals & success metrics

| Goal | Metric |
|---|---|
| Fast time-to-value | First assessment completed < 30 min (AI interview) |
| Multi-framework leverage | 1 answer set scores ≥ 2 frameworks (crosswalk) |
| Conversion | Free → paid plan conversion ≥ 10% |
| Consultant efficiency | Consultant manages ≥ 10 clients per seat |
| Resilience | 100% of assessment/report features work with AI offline |
| Audit readiness | Every assessment exports PDF + Excel with evidence + audit trail |

---

## 3. Personas & roles

| Persona | Role | Needs |
|---|---|---|
| **Platform Owner** | `SUPER_ADMIN` | Manage tenants, framework/control library, plans, knowledge base, platform analytics |
| **Consultant / Auditor** | `CONSULTANT` | Run assessments for many client orgs; gap reports; assign remediation + training; white-label; track closure |
| **Org Admin** (DPO/CISO) | `ORG_ADMIN` | Run org's assessments, manage users/seats, billing, approvals |
| **Member** | `MEMBER` | Complete assigned assessments/tasks/training; upload evidence |
| **Visitor** | — | Marketing, pricing, sign up, free Academy preview |

---

## 4. Scope — functional requirements (by module)

### M1. Compliance Assessment (Assessment Engine — rule-based, no AI)
- **FR-1.1** Classify the org (Data Fiduciary / SDF / Processor / Govt / Exempt) with rationale.
- **FR-1.2** Intake via **AI Interview** (default) or **static wizard** (fallback): company profile + scope (departments, data categories, processing activities, third parties).
- **FR-1.3** Select applicable **universal controls** for the chosen framework(s) via rule engine.
- **FR-1.4** Checklist: per control-question status (Implemented / Partial / Not Implemented / N/A) + notes.
- **FR-1.5** **Evidence per question**: upload file / link URL / status (Pending→Uploaded→Verified→Rejected).
- **FR-1.6** **Control dependency flagging**: unmet prerequisite auto-blocks dependents.
- **FR-1.7** Compute score per control / category / **per framework** (crosswalk) + overall + maturity level.
- **FR-1.8** Gap analysis (all non-implemented / partial items, risk-ranked).

### M2. Privacy Governance
- **FR-2.1** RoPA generator (department × data × purpose × legal basis × retention × recipients × owner) → Excel + PDF.
- **FR-2.2** Data Flow Mapping (sources → storage → sharing) + diagram + Personal Data Inventory.
- **FR-2.3** Vendor Privacy Assessment (processes PII? DPA signed? security assessed? data location?) → vendor risk register.
- **FR-2.4** **Asset & System Inventory** (System / Owner / Data Type / Criticality).
- **FR-2.5** Domain assessments: Consent Lifecycle, Data Principal Rights, Breach Readiness → per-domain maturity scores.
- **FR-2.6** Privacy Maturity Model (Level 1–5, current/target, effort).

### M3. AI Copilot (AI Engine — additive, rule-only fallback)
- **FR-3.1** **AI Compliance Interview** (USP): conversational adaptive intake building profile/RoPA/scope.
- **FR-3.2** AI Recommendations per gap (fix · priority · effort · timeline · owner).
- **FR-3.3** AI Policy Generation (privacy policy, retention, consent notice, employee notice, DPA).
- **FR-3.4** AI Remediation Roadmap (90-day, phased).
- **FR-3.5** Training mapping (gap → Academy lesson).
- **FR-3.6** Guardrails: structured input only (no raw PII); section/penalty text from DB only; schema-validated; 60s timeout; returns null → rule-based result shown.

### M4. Reporting
- **FR-4.1** **Executive Dashboard** (CXO): readiness %, top risks, investment level, maturity.
- **FR-4.2** **Compliance Readiness Estimator**: Readiness Score · Effort · Timeline · Budget band.
- **FR-4.3** **Management Action Plan** (Priority | Activity | Owner | Due) between Gap and Remediation; accept → spawns remediation tasks.
- **FR-4.4** **Audit Dashboard** (auditor): control-by-control, evidence, register.
- **FR-4.5** **Risk Heat Map** (likelihood × impact).
- **FR-4.6** **Benchmarking Dashboard** (anonymised peer comparison; k-anonymity).
- **FR-4.7** Exports: PDF, Excel (+ DOCX for policies).

### M5. Training & Awareness (supporting, free)
- **FR-5.1** Academy (both courses, quizzes, scenarios, glossary, case studies, assignments, certificates) — free for all signed-in users.
- **FR-5.2** Contextual surfacing from compliance gaps; assignable by Admin/Consultant.

### Consultant Workspace (managed delivery)
- **FR-6.1** Create & manage many client orgs (ClientEngagement).
- **FR-6.2** Run assessment → gap report → **assign remediation tasks** → **track closure**.
- **FR-6.3** White-label reports; bulk seats; assign assessments + training.

### Workflow & Approval Engine (Enterprise)
- **FR-7.1** Maker-checker chains (Assessment → Manager → Compliance → Approved).
- **FR-7.2** Applies to assessment/policy/exception/risk-acceptance; full audit trail; lock-on-approve.

### Regulatory Watch (future / premium)
- **FR-8.1** Regulatory update feed mapped to impacted controls; notify affected orgs.

### Platform / Admin
- **FR-9.1** Universal Control Library + Framework CRUD (Super Admin).
- **FR-9.2** Plans & subscription management; **Razorpay Subscriptions** billing.
- **FR-9.3** Multi-tenant (every record scoped by `orgId`); RBAC.
- **FR-9.4** Audit log of all state changes.
- **FR-9.5** DPDP-on-itself: export/delete of org's own compliance data.

---

## 5. Non-functional requirements
- **Resilience:** Assessment Engine fully functional with AI disabled (hard separation `lib/assessment/*` vs `lib/ai/*`).
- **Security:** server-side RBAC + tenant scoping on every query; hashed passwords; signed evidence URLs; secrets in env.
- **Performance:** assessment generation (rule) < 1s; AI calls async with loading states, ≤ 60s.
- **Privacy:** benchmarking uses anonymised aggregates only (k-anonymity threshold).
- **Auditability:** every create/update/approve writes `AuditLog`.
- **i18n:** EN + HI (carried from Academy).
- **Accessibility:** WCAG AA (the platform also *sells* accessibility audits).

---

## 6. Commercial model
- SaaS subscription per Organization; tiers **Free / Starter / Professional / Enterprise / Consultant** + per-framework add-ons.
- Academy **free** in all plans (lead magnet). Paid tiers monetise assessments, AI, governance, frameworks, enterprise workflow.
- Billing: **Razorpay Subscriptions** (recurring). No course charges.
- Feature gating via `hasPlanFeature(orgId, feature)`.

---

## 7. Pricing (placeholders — to confirm)
| Tier | Price (₹, TBD) | Gate |
|---|---|---|
| Free | 0 | Academy + 1 assessment (watermarked) |
| Starter | X/mo | Unlimited DPDP assessment + reports |
| Professional | Y/mo | + AI Copilot + Governance modules |
| Enterprise | custom | + Approval engine, DPO copilot, monitoring, SSO, branding |
| Consultant | custom | Multi-client + white-label |
| Framework add-on | per framework | ISO/RBI/SEBI/… |

---

## 8. Out of scope (now)
Native mobile; local LLM/custom training; SCORM/LMS integration; live instructor;
automated evidence collection from systems (manual upload first); frameworks beyond
the seeded set (data-ready).

---

## 9. Release plan (phases → see Sprint Backlog)
P0 Rebrand/Shell · P1 Universal Control Library + Assessment Engine + Evidence +
Estimator + Action Plan · P2 Billing · P3 AI Copilot · P4 Governance + System
Inventory + Heat Map · P5 Integration · P6 Policy/Enterprise + Approval Engine +
Benchmarking · P7 Consultant Workspace · P8 2nd framework (ISO 27701) · P9 Hardening
· P10 Regulatory Watch (future).

**MVP = Phases 0–4** (sellable self-service SaaS for DPDP).
