# Dataspace GovernanceOps AI — Master Workflow (Final)

> **The product:** an AI-powered, **multi-framework governance, risk & compliance
> (GRC) platform**, sold as **SaaS**. DPDP is the first module; ISO 27001/27701,
> RBI Cyber Security, RBI CSOC, SEBI Cyber Security & Cyber Resilience,
> Accessibility Audit, Vendor Risk Management plug in later **without redesign**.
> Bigger than a privacy tool — it aligns with Dataspace's full consulting book
> (SEBI-regulated entities, stock brokers, NBFCs, financial institutions).
>
> **Status:** 🧊 **ARCHITECTURE FROZEN — APPROVED FOR EXECUTION.** No code yet (awaiting "go").
> **Supersedes:** `WORKFLOW.md` (Academy) + `COMPLIANCE-PLATFORM-WORKFLOW.md`.
> **Incorporates the v3 review:** (1) Assessment Engine separated from AI Engine,
> (2) Framework Engine, (3) Executive Dashboard, (4) AI Compliance Consultant as
> entry point, (5) Training demoted from "pillar" to a supporting capability.
> **+ 4 improvements (v4, locked):** (6) **Evidence management in Phase 1**
> (every question: upload/link/status), (7) **Compliance Readiness Estimator**
> (timeline/effort/budget from readiness), (8) **Control Dependency Mapping**
> (missing prerequisite auto-flags dependents), (9) **Dataspace Consultant
> Workspace** (create client → assess → gap report → assign remediation → track
> closure — the managed-compliance revenue engine).
> **+ v5 (locked):** (10) rebrand **PrivacyOps → GovernanceOps AI** (multi-framework
> GRC), (11) **Management Action Plan** between Gap and Remediation, (12) renamed
> **Compliance Readiness Estimator**.
> **+ v6 (locked):** (13) **Risk Heat Map** (likelihood × impact, Phase 4),
> (14) **Benchmarking Dashboard** (anonymised peer comparison, premium Phase 6),
> (15) **Regulatory Watch / Update Engine** (regulatory change → impacted controls,
> future Phase 10).
> **+ v7 (locked):** (16) **Universal Control Library** — crosswalk model
> (`UniversalControl → FrameworkMapping → Question`) so one answer scores many
> frameworks ("answer once, satisfy DPDP + ISO + RBI + SEBI"). The GRC moat.
> **+ v8 final (locked — architecture now frozen):** (17) **Asset & System
> Inventory** (Phase 4), (18) **Workflow & Approval Engine** — maker-checker
> chains for assessment/policy/exception/risk-acceptance (Phase 6 / Enterprise).
>
> **The product is four things in one:** Governance/GRC Platform · AI Compliance
> Consultant · Training Platform · **Consulting Delivery Platform**.

---

## 0. Product structure (final)

```
                      DATASPACE GOVERNANCEOPS AI
   ┌──────────────────────────────────────────────────────────────┐
   │ 1. COMPLIANCE ASSESSMENT   2. PRIVACY GOVERNANCE                │
   │    • Classification           • RoPA                            │
   │    • Checklist                 • Data Flow Mapping              │
   │    • Gap Assessment           • Vendor Assessment              │
   │    • Risk Assessment          • Consent Management             │
   │    • Evidence (per question)   • Rights Management             │
   │    • Control Dependencies      • Maturity Model                │
   │                                                                │
   │ 3. AI COPILOT              4. REPORTING                         │
   │    • AI Interview (USP)        • Executive Dashboard (CXO)      │
   │    • Recommendations          • Readiness Estimator           │
   │    • Policy Generation        • Audit Dashboard (auditor)      │
   │    • Remediation Plan         • PDF / Excel Reports            │
   │                                                                │
   │ 5. TRAINING & AWARENESS  (supporting capability)               │
   │    • Academy (free)  • Assignments  • Certification            │
   └──────────────────────────────────────────────────────────────┘
        ▲ delivered standalone (self-service SaaS)  OR  via ▼
   ┌──────────────────────────────────────────────────────────────┐
   │ DATASPACE CONSULTANT WORKSPACE  (managed-compliance delivery)  │
   │   create client → run assessment → gap report → assign         │
   │   remediation → track closure → ongoing managed compliance     │
   └──────────────────────────────────────────────────────────────┘
```

> **Training is a supporting capability, not a co-equal pillar.** Clients buy
> compliance software first; training reinforces it (and is free — a lead magnet).
> The product leads with Compliance + Governance + AI Copilot.
>
> **The Consultant Workspace is the revenue engine.** Most consulting income is
> from *remediation and managed compliance*, not one-off assessments — so the
> platform is also a delivery tool consultants run on behalf of many clients.

---

## 1. Layered architecture — the two engines are SEPARATE

This is the most important structural rule. The **Assessment Engine** (deterministic,
rule-based) and the **AI Engine** (OpenAI) are independent layers. The platform is
fully functional **without AI**; AI is purely additive.

```text
                Company Information  (form  OR  AI Interview)
                          │
        ┌─────────────────▼─────────────────┐
        │   ASSESSMENT ENGINE (rule-based)   │   ← deterministic, no external calls
        │   • Classification                 │
        │   • Applicable controls (framework)│
        │   • Compliance score               │
        │   • Gap analysis                   │
        │   • Rule-based risk rating         │
        └─────────────────┬─────────────────┘
                          │  (complete, scorable, reportable on its own)
                          ▼
        ┌───────────────────────────────────┐
        │   AI ENGINE (OpenAI)  — optional   │   ← additive layer
        │   • Recommendations                │
        │   • Remediation roadmap            │
        │   • Policy generation              │
        │   • Risk narrative                 │
        │   • Training mapping               │
        └───────────────────────────────────┘

If OpenAI is down / no key:
  ✓ Assessment runs        ✓ Score computes      ✓ Gaps identified
  ✓ Reports generate       ✓ Dashboards render   ✗ Only AI features pause
```

**Code separation:**
- `src/lib/assessment/*` — engine: classification, rules, scoring, gap, risk. **Zero AI imports.**
- `src/lib/ai/*` — AI Copilot: interview, recommendations, policy, roadmap. Calls the assessment engine's *output*, never the reverse.
- An AI feature failing returns `null` → UI shows rule-based result + "AI unavailable", never an error.

---

## 2. Universal Control Library + Framework Engine (the GRC core)

The most important structural decision. Instead of binding controls to one
framework, model a **Universal Control Library** (a "common control framework" /
crosswalk) where each control maps to *many* frameworks. **Answer once → satisfy
(and score) every framework that control touches.** This is how large GRC products
are structured, and it's Dataspace's moat.

```text
UniversalControl          (e.g. "Privacy Notice", "Vendor Assessment", "Incident Mgmt")
   |- ControlQuestion         (granular audit questions  — answered ONCE)
   |- ControlDependency       (depends on other universal control(s))
   `- FrameworkMapping  --->  one universal control maps to MANY frameworks:

        Universal Control     DPDP    ISO 27701   RBI    SEBI
        ------------------    ----    ---------   ---    ----
        Privacy Notice        s.5     6.2         ok     ok
        Vendor Assessment     s.8(2)  7.x         ok     ok
        Incident Management   s.8(6)  6.x         ok     ok

Framework catalog (8 sellable modules): 1 DPDP · 2 ISO 27001 · 3 ISO 27701 ·
4 RBI Cyber Security · 5 RBI CSOC · 6 SEBI Cyber Security & Resilience ·
7 Accessibility Audit · 8 Vendor Risk Management
```

**How it works — answer once, score everywhere:**
- A `UniversalControl` (e.g. *Privacy Notice*) owns the questions + evidence.
- `FrameworkMapping` links it to each framework's clause (DPDP s.5, ISO 27701 6.2,
  RBI, SEBI) with a per-framework reference + weight.
- Client answers **"Privacy Notice — Implemented"** *once* → the platform
  auto-marks **DPDP s.5, ISO 27701 6.2, RBI & SEBI** privacy requirements. No
  repeated questions.

**Why this is the moat (huge for banks / brokers / NBFCs):**
- **One assessment satisfies multiple frameworks** simultaneously.
- **Cross-framework gap analysis** from a single answer set
  ("72% DPDP · 64% ISO 27701 · 58% RBI").
- **Audit automation** — evidence collected once is reused across frameworks.

**Rollout:**
- **DPDP ships first** — the 250-question xlsx seeds `ControlQuestion`s under
  ~28 `UniversalControl`s, each with a **DPDP `FrameworkMapping`**.
- **Adding a framework later = adding `FrameworkMapping` rows** (+ a few new
  universal controls where coverage differs) — *not* re-authoring questions.
- Each framework remains a **sellable add-on module** (plan-gated). The engine, UI,
  scoring, reports and AI layer are all framework-generic.

---

## 3. The five modules

### Module 1 · Compliance Assessment (Assessment Engine)
Classification → applicable controls (per selected framework) → checklist with
status entry → compliance score (per control / category / framework) → gap
analysis → rule-based risk rating. **All deterministic.**

- **Evidence per question** *(Phase 1)*: every assessment item supports **Upload
  Evidence** (file) / **Link Evidence** (URL) / **Evidence Status**
  (Pending → Uploaded → Verified → Rejected). Auditors require this from day one.
- **Control Dependency flagging** *(Phase 1)*: controls declare prerequisites
  (e.g. *Privacy Policy → Consent Notice → Data Principal Rights*). If a
  prerequisite is `not_implemented`, the engine **auto-flags dependent controls**
  as blocked and orders remediation accordingly.

### Module 2 · Privacy Governance
RoPA Generator · Data Flow Mapping (sources/storage/sharing + diagram) · Vendor
Privacy Assessment (DPA/security/location → vendor risk register) · Consent
Lifecycle Management · Data Principal Rights Management · Privacy Maturity Model.

- **Asset & System Inventory** *(Phase 4):* a register of the org's systems —
  **System · Owner · Data Type · Criticality** (e.g. CRM/Sales/Customer/High;
  HRMS/HR/Employee/High; ERP/Finance/Financial/Critical). Many compliance gaps
  originate from *systems*, not policies, so the inventory feeds RoPA, data-flow,
  vendor links, and per-control evidence — and serves **DPDP, ISO 27001/27701,
  RBI, SEBI** alike. Foundation for future **automated evidence collection**.

### Module 3 · AI Copilot (AI Engine)
- **AI Compliance Consultant (the USP):** the primary entry point is **"Start AI
  Interview"**, not "Start Assessment". Conversational, adaptive intake that
  auto-builds the profile, RoPA, control mapping, risk register and checklist
  from a dialogue. (Static form stays as the no-AI fallback.)
- AI Recommendations (gap → fix → priority → effort → timeline → owner)
- Policy Generation (privacy policy, retention, consent notice, employee notice, DPA)
- Remediation Plan (90-day roadmap)
- Training mapping (gap → the Academy lesson that fixes it)

### Module 4 · Reporting
- **Executive Dashboard (CXO):** readiness % (big), top risks, investment level
  (Low/Med/High), estimated compliance timeline (e.g. "90 days"), maturity level.
  This is what decision-makers buy.
- **Compliance Readiness Estimator** *(Phase 1, deterministic):* outputs
  **Readiness Score · Estimated Effort · Estimated Timeline · Estimated Budget**
  from the score + open high-priority gaps. Budget/effort bands are rule-based and
  admin-configurable — a strong executive demo asset ("how long / how much?").
- **Management Action Plan** *(Phase 1, between Gap and Remediation):* an
  executive-facing prioritised plan derived from the open gaps —
  **Priority | Activity | Owner | Due Date** — e.g.

  | Priority | Activity | Owner | Due |
  |---|---|---|---|
  | Critical | Privacy Policy | Legal | 30 days |
  | High | Consent Framework | IT | 45 days |
  | Medium | Vendor Review | Procurement | 60 days |

  Executives often want this *more than* the detailed gap report. Rule-based in
  Phase 1 (priority/owner/due from control metadata + dependencies); **AI-refined
  in Phase 3**; **accepting it spawns `RemediationTask`s** that the Consultant
  Workspace tracks to closure. Flow: **Assessment → Gap Report → Management Action
  Plan → Remediation.**
- **Audit Dashboard (auditor):** control-by-control status, evidence, gap detail,
  full register.
- **Risk Heat Map** *(Phase 4):* a **Likelihood × Impact** matrix (Low/Med/High
  each axis) plotting risk findings into the 9-cell grid — green/amber/red zones.
  Auditors and execs both expect this. Drillable to the underlying controls.

  ```
  Likelihood ↑
     High  │ □ □ ■
     Med   │ □ ■ □
     Low   │ ■ □ □
           └──────────→ Impact
            Low Med High
  ```
- **Benchmarking Dashboard** *(premium, Phase 6):* anonymous peer comparison —
  "Your DPDP Readiness **72%** vs Industry Average **61%**", by framework and
  industry sector. Powerful for management reporting. Uses **anonymised,
  aggregated** cross-tenant snapshots only (k-anonymity threshold; no per-org data
  ever exposed) — privacy-by-design, since we practise what we sell.
- **PDF + Excel reports** (Executive Summary, Detailed Assessment, RoPA, Vendor
  Register, Maturity Report, Risk Heat Map); DOCX for policies.

### Module 5 · Training & Awareness (supporting, free)
The existing Academy — both courses, quizzes, scenarios, glossary, case studies,
assignments, certificates — **re-homed under the platform and free for all**.
Surfaced contextually (gap → recommended lesson), not as a headline pillar.

### Consultant Workspace (managed-compliance delivery — the revenue engine)
A delivery layer over Modules 1–4 for audit/consulting firms (Dataspace's own
market). One consultant manages **many client orgs**:
**create client → run assessment → generate gap report → assign remediation tasks
→ track closure → ongoing managed compliance.** Most consulting revenue comes from
**remediation and managed compliance**, not one-off assessments — so this is
where recurring value concentrates. Includes white-label reports, bulk seats, and
the ability to assign both assessments **and** training to client staff.
*(Phase 7; entities `ClientEngagement` + `RemediationTask`.)*

### Regulatory Update Engine — "Regulatory Watch" (premium, future)
A monitored feed of regulatory changes — **DPDP Rules updated · RBI circular
issued · SEBI cyber circular updated · CERT-In directions** — mapped to the
Framework Engine. When a change lands, the platform flags the affected framework
controls and notifies impacted orgs:

```
⚠ New regulatory change detected — DPDP Rules updated.
   3 controls impacted · 2 of your assessments need review.
```

Because every universal control is already framework-mapped (`FrameworkMapping`),
an update is just a new `RegulatoryUpdate` linked to the controls it touches —
and it cascades to **all** frameworks that share those controls. **A strong
premium / Enterprise feature and a recurring-value hook** (compliance is never
"done"). *(Future — Phase 10; entity `RegulatoryUpdate`.)*

### Workflow & Approval Engine (Enterprise)
Regulated banks/NBFCs require **maker-checker approval chains** on governance
artifacts. A configurable engine drives:
```
Assessment Completed → Manager Review → Compliance Review → Approved
```
Applies to **assessment approval, policy approval, exception approval, and risk
acceptance** workflows. Each step records approver, decision, comments and
timestamp (full audit trail); items are locked once approved and re-open on
material change. *(Phase 6 / Enterprise edition; entities `ApprovalWorkflow`,
`ApprovalStep`, `ApprovalRequest`.)*

---

## 4. SaaS pricing (Academy free; frameworks/AI are the upsell)

Per-`Organization` subscription. **Training is free in every plan** (lead magnet).
Paid tiers monetise assessments, AI, governance, and additional frameworks.

| Tier | Key inclusions |
|---|---|
| **Free** | **Full Academy + certificates** · 1 DPDP assessment (watermarked reports) · 1 user |
| **Starter** | Unlimited DPDP assessments + scoring + clean PDF/Excel · Executive + Audit dashboards · N users |
| **Professional** | + **AI Copilot** (interview, recommendations, policies, remediation) · **Governance** (RoPA, data flow, vendor, consent, rights, maturity) · more users |
| **Enterprise** | + DPO Copilot · Continuous Monitoring · Evidence Repository · SSO/Azure AD · branding · SLA |
| **Consultant** | Multi-client · white-label · assign assessments **and** training · bulk seats |
| **Framework add-ons** | ISO 27001 / 27701 / RBI / SEBI / CERT-In / PCI modules — per-framework add-on on Pro+ |

**Feature → plan gate** (`hasPlanFeature`):

| Feature | Free | Starter | Pro | Enterprise | Consultant |
|---|:--:|:--:|:--:|:--:|:--:|
| Academy (both courses) + certificates | ✓ | ✓ | ✓ | ✓ | ✓ |
| DPDP assessment (rule-based) | 1 | unlimited | ✓ | ✓ | ✓ |
| Executive + Audit dashboards | basic | ✓ | ✓ | ✓ | ✓ |
| PDF / Excel reports | watermark | ✓ | ✓ | ✓ | white-label |
| AI Copilot (interview, recos, policies) | — | — | ✓ | ✓ | ✓ |
| Governance (RoPA, data flow, vendor, maturity) | — | — | ✓ | ✓ | ✓ |
| Additional frameworks (ISO/RBI/SEBI…) | — | — | add-on | add-on | add-on |
| DPO copilot / monitoring / evidence | — | — | — | ✓ | ✓ |
| SSO / branding / multi-client | — | — | — | SSO+brand | full |

Prices = your call (placeholders until set). Billing = **Razorpay Subscriptions**
(recurring); courses are free, so no course checkout — subscriptions sell GovernanceOps.

---

## 5. Domain model (framework-agnostic + engine-separated)

**Universal Control Library + Framework Engine (new core):**
```
Framework        { key, name, version, description, isActive, planTier? }
UniversalControl { code, category, title, description, riskWeight,
                   applicabilityRules(JSON), evidence, owner, department,
                   frequency }                          # framework-agnostic control
FrameworkMapping { universalControlId, frameworkId, reference, weight,
                   penaltyExposure }                    # 1 control → N frameworks (crosswalk)
ControlQuestion  { universalControlId, text, helpText, evidenceRequired, order }
ControlDependency{ universalControlId, dependsOnControlId }   # prerequisite mapping
```
> `AssessmentItem` answers attach to `ControlQuestion`/`UniversalControl`; scoring
> per framework aggregates over that framework's `FrameworkMapping`s → one answer
> set produces a score for **every** mapped framework.

**Assessment Engine (rule-based):**
```
CompanyProfile   { orgId, name, industry, regulatory flags, customerType,
                   dataSubjectCategories[], … }
Classification   { assessmentId, role(fiduciary|SDF|processor|govt|exempt),
                   rationale }
Assessment       { orgId, frameworkIds[], companyProfileId, status,   # 1+ frameworks in scope
                   overallScore, maturityLevel, readinessScore,       # Readiness Estimator
                   estimatedDays, effortLevel, budgetBand,
                   blockedCount }                            # dependency flags
FrameworkScore   { assessmentId, frameworkId, score, maturityLevel }  # per-framework (crosswalk)
ActionPlanItem   { assessmentId, priority(critical|high|med|low), activity,      # Management
                   ownerRole, dueDate, sourceControlId, accepted, aiRefined }    # Action Plan
AssessmentScope  { assessmentId, departments[], dataCategories[], activities[], thirdParties[] }
AssessmentItem   { assessmentId, universalControlId, controlQuestionId, applicable,
                   status, score, riskRating, owner, targetDate, remediationStatus,
                   blocked }                                 # answered once → scored across frameworks
RiskFinding      { assessmentId, universalControlId, riskRating, description, mitigation }
Evidence         { assessmentItemId, kind(file|link), fileUrl|url, fileName,    # NEW (Phase 1)
                   status(pending|uploaded|verified|rejected), note, uploadedBy, uploadedAt }
```

**AI Engine (optional, additive — separate namespace):**
```
InterviewSession { assessmentId, transcript[], state(JSON), status }
(AI writes into AssessmentItem.recommendation/priority/effort/timeline/ownerRole
 + Assessment.executiveSummary/roadmap — all nullable, rule-only safe)
GeneratedPolicy  { orgId, type, content, format }
```

**Governance:** DataFlowSource, DataFlowStorage, Vendor, RopaEntry,
DomainAssessment(consent|rights|breach), MaturityResult.
```
SystemAsset      { orgId, name, owner, dataTypes[], criticality(low|med|high|critical),  # Asset &
                   hostingType, vendorId?, notes }                                        # System Inventory (NEW)
```

**Workflow & Approval Engine (Enterprise, new):**
```
ApprovalWorkflow { orgId, kind(assessment|policy|exception|risk_acceptance), steps[] }
ApprovalRequest  { workflowId, targetType, targetId, status(pending|approved|rejected),
                   currentStep, createdAt }
ApprovalStep     { requestId, order, approverRole|approverUserId, decision,
                   comment, decidedAt }                          # maker-checker audit trail
```

**Intelligence / reporting (new):**
```
BenchmarkSnapshot { frameworkId, industry, periodKey, sampleSize,   # anonymised aggregates
                    avgReadiness, p50, p90 }                        # k-anonymity enforced
RegulatoryUpdate  { frameworkId, source(dpdp|rbi|sebi|certin), title, summary,
                    publishedAt, impactedControlIds[], status }     # Regulatory Watch (future)
# Risk Heat Map is derived at query time from RiskFinding (likelihood × impact) — no table.
```

**SaaS / platform:** Plan, Subscription, ControlLessonMap (gap→lesson).

**Consultant Workspace (managed delivery):**
```
ClientEngagement { consultantUserId, clientOrgId, status, createdAt }   # consultant ↔ client
RemediationTask  { assessmentItemId, assignedToUserId, title, description,
                   priority, dueDate, status(open|in_progress|blocked|closed),
                   closedAt, evidenceId? }                              # assign & track closure
TaskAssignment   { userId, kind(assessment|course|task), refId, assignedBy, dueDate }
```

**Keep (Academy, built):** Course, Module, Lesson, Quiz, Question, Scenario, Term,
CaseStudy, Assignment, Enrollment, progress, Certificate.

Everything carries **`orgId`** (multi-tenant SaaS).

---

## 6. Information architecture (routes)

```
Marketing            /  /pricing  /features  /about  /contact  /privacy /terms  /verify/[serial]

App — Compliance     /compliance                      Executive + Audit dashboard
                     /compliance/new                  intake (AI Interview default · form fallback)
                     /compliance/[id]/{classification,checklist,gap,
                                       action-plan,risk,data-flow,ropa,vendors,
                                       systems,consent,rights,maturity,
                                       remediation,reports}
App — Approvals      /approvals                        maker-checker queue (Enterprise)
App — AI Copilot     /copilot                         AI consultant / Q&A (Enterprise)
                     /compliance/[id]/interview        AI Compliance Interview
                     /compliance/policies              policy generation
App — Reporting      /dashboard                        unified executive home
                     (report downloads under each assessment)
App — Training       /academy/*                        re-homed Academy (free)
App — Shared         /account  /billing  /admin/{users,orgs,frameworks,controls,
                                                  plans,subscriptions,analytics,audit}
```

Top nav: **Dashboard · Compliance · Governance · AI Copilot · Reports · Training ·
Billing · [Admin]**.

---

## 7. Cross-module integration (kept, but training is supporting)
- **Gap → Training:** a failed control deep-links to the Academy lesson covering
  that DPDP section (`ControlLessonMap`).
- **Training → Maturity:** % staff trained feeds the maturity "people" dimension.
- **Assign & track:** Admins/Consultants assign assessments and courses; one
  progress view. Training appears *because of* a compliance gap — supporting, not
  headline.

---

## 8. Master delivery plan (phased)

Each phase ships green and is demoable. The **engine separation** and **framework
engine** are foundational, so they land first.

| Phase | Scope | Est. |
|---|---|---|
| **0 · Rebrand & Shell** | Name → Dataspace GovernanceOps AI; 5-module nav; re-home Academy → `/academy` (free, supporting); unified `/dashboard` skeleton | 1.5d |
| **1 · Universal Control Library + Assessment Engine** | `Framework/UniversalControl/FrameworkMapping/ControlQuestion/ControlDependency` schema; seed **DPDP** from xlsx (questions under universal controls + DPDP mappings); `src/lib/assessment/*` (classification, rules, scoring, gap, rule-risk, **dependency flagging**) — **no AI**; checklist UI with **Evidence per question (upload/link/status)**; **Compliance Readiness Estimator**; **Management Action Plan** (rule-based); PDF/Excel; **Executive + Audit dashboards** | 5.5d |
| **2 · SaaS Billing & Gating** | Plan/Subscription; Razorpay Subscriptions + webhook; `/billing`; `hasPlanFeature`; Academy free; new `/pricing` | 2.5d |
| **3 · AI Copilot (separate engine)** | `src/lib/ai/*`; **AI Compliance Interview** (USP, default entry); recommendations; **AI-refined Management Action Plan**; remediation roadmap; risk narrative; rule-only fallback throughout | 3d |
| **4 · Privacy Governance** | RoPA, Data Flow, Vendor, Consent, Rights, Maturity Model + **Asset & System Inventory** + dashboard charts + **Risk Heat Map** (likelihood × impact) | 5d |
| **5 · Integration & Training mapping** | `ControlLessonMap`; gap→lesson links; training→maturity; assign & track; org readiness cert | 1.5d |
| **6 · Policy Gen + Enterprise** | AI Policy Generator; DPO Copilot; Continuous Monitoring; **Benchmarking Dashboard** (anonymised peer comparison); **Workflow & Approval Engine** (maker-checker: assessment/policy/exception/risk-acceptance); **Advanced Evidence Repository** (bulk, versioning — basic evidence already in P1); DOCX | 4.5d |
| **7 · Consultant Workspace (revenue engine)** | `ClientEngagement` + `RemediationTask`; consultant dashboard (many clients); full delivery flow **create client → run assessment → gap report → assign remediation tasks → track closure → managed compliance**; white-label reports; bulk seats + assign training | 3.5d |
| **8 · Additional Frameworks (crosswalk proof)** | Add **ISO 27701 `FrameworkMapping`s** onto existing universal controls (+ a few new controls) to prove "answer once → score DPDP **and** ISO"; cross-framework gap view | 2d |
| **9 · Hardening & Launch** | Admin (frameworks/controls/plans), audit, DPDP-on-itself, CI, SEO, review | 1.5d |
| **10 · Regulatory Watch (future/premium)** | `RegulatoryUpdate` feed (DPDP/RBI/SEBI/CERT-In) mapped to impacted controls; change alerts + "N controls impacted" notifications; re-assessment prompts | 2.5d |

**Rough total:** ~31 days for Phases 0–9 (+2.5d for the future Phase 10 Regulatory
Watch). Phases 0–4 = a sellable self-service SaaS (DPDP, assessment + evidence +
readiness estimator + action plan + AI + governance + system inventory + heat map
+ dashboards + billing). 5–9 = synergy, premium (benchmarking, **approval engine**),
the **Consultant Workspace** (managed-compliance revenue engine), and the
multi-framework proof.

> **Engine-separation is enforced from Phase 1:** the assessment engine is built
> and fully working (scores, gaps, reports, dashboards) *before* any AI code
> exists. AI (Phase 3) only reads engine output.

---

## 9. Migration & compatibility
- Academy `/learn/*` → `/academy/*` (redirects); both courses **free**; flagship
  ₹4,999 removed; per-course purchase retired; existing buyers unaffected.
- New schema is the **Universal Control Library** (`UniversalControl` +
  `FrameworkMapping` + `ControlQuestion`); DPDP seeded as the first framework via
  mappings. Additive; no destructive changes. Adding ISO/RBI/SEBI later = new
  `FrameworkMapping` rows, not new questions.

---

## 10. Decisions to confirm (review first)

| # | Decision | Recommended default |
|---|---|---|
| A | **Universal Control Library + Framework Engine** — crosswalk model now (DPDP first, others as `FrameworkMapping` data)? | ✅ Yes — the key structural change |
| B | **Engine separation** — `assessment/*` (no AI) vs `ai/*` strictly separated? | ✅ Yes — enterprise-grade resilience |
| C | **AI Interview as default entry** ("Start AI Interview"), form as fallback? | ✅ Yes — the USP |
| D | **Executive Dashboard** (CXO) + Audit Dashboard as distinct views? | ✅ Yes |
| E | **Training demoted** to a supporting capability (free), not a co-equal pillar? | ✅ Yes |
| F | Billing provider | Razorpay Subscriptions |
| G | Plan tiers + framework add-on model | As §4 |
| H | Actual prices (₹/tier) | You set; placeholders until then |
| I | Tenancy multi-tenant from start | Yes |
| J | 2nd framework to seed in Phase 8 | ISO 27701 (closest to DPDP) |
| K | Brand name exact + logo | Confirm |
| L | **Evidence in Phase 1** (upload/link/status per question) | ✅ Confirmed |
| M | **Compliance Readiness Estimator** (timeline/effort/budget bands) | ✅ Confirmed |
| N | **Control Dependency Mapping** (auto-flag blocked dependents) | ✅ Confirmed |
| O | **Consultant Workspace** as the managed-compliance revenue engine (Phase 7) | ✅ Confirmed |
| P | Evidence file storage provider (P1 basic → P6 advanced) | Cloudflare R2 / S3; local for dev |
| Q | **Rebrand → Dataspace GovernanceOps AI** (multi-framework GRC, 8 modules) | ✅ Confirmed |
| R | **Management Action Plan** between Gap and Remediation | ✅ Confirmed |
| S | **Compliance Readiness Estimator** (renamed from Timeline Calculator) | ✅ Confirmed |
| T | **Risk Heat Map** (likelihood × impact) in Reporting — Phase 4 | ✅ Confirmed |
| U | **Benchmarking Dashboard** (anonymised peer comparison) — premium Phase 6 | ✅ Confirmed |
| V | **Regulatory Watch / Update Engine** — future Phase 10 (premium) | ✅ Confirmed |
| W | **Universal Control Library** (crosswalk: 1 control → N frameworks; answer once, score everywhere) | ✅ Confirmed — the GRC moat |
| X | **Asset & System Inventory** (System/Owner/Data Type/Criticality) — Phase 4 | ✅ Confirmed |
| Y | **Workflow & Approval Engine** (maker-checker chains) — Phase 6 / Enterprise | ✅ Confirmed |

---

## 11. Out of scope (for now)
Native mobile; local LLM/custom training; SCORM/LMS integration; live instructor;
automated evidence *collection* from systems (manual upload first); frameworks
beyond the seeded set (data-ready, content later).

---

## 12. Reference docs
- `COMPLIANCE-PLATFORM-WORKFLOW.md` — detailed module specs (RoPA, data flow,
  vendor, maturity, interview, AI guardrails) — still authoritative for the *how*.
- `WORKFLOW.md` — original Academy spec (now Module 5; fully built).
- `COMPLIANCE-TASKS.md` — to be **regenerated** to this final 10-phase structure.

---

## 13. Next step
**Architecture is frozen and approved for execution.** On your **"go"** I will:
1. **Regenerate the detailed task list** (`COMPLIANCE-TASKS.md` → renamed
   `GOVERNANCEOPS-TASKS.md`) for all 10 phases, dependency-wired;
2. Start **Phase 0 — Rebrand & Unified Shell** (rename to GovernanceOps AI,
   5-module nav, re-home Academy, unified dashboard skeleton).

Only `[H]` actual prices and `[K]` final logo are outstanding inputs — neither
blocks Phase 0. Say **"go"** to begin.
