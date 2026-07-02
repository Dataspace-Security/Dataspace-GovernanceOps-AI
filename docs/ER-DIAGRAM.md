# ER Diagram — Dataspace GovernanceOps AI

> Entity-relationship model for the new GovernanceOps entities, plus the key
> existing platform entities they attach to. Rendered as Mermaid (`erDiagram`).
> Existing Academy entities (Course/Module/Lesson/Quiz/…) are summarised, not
> re-drawn in full. Every GovernanceOps record is tenant-scoped by `orgId`.

```mermaid
erDiagram
    Organization ||--o{ User : "has"
    Organization ||--o| Subscription : "has"
    Subscription }o--|| Plan : "on"

    Organization ||--o{ CompanyProfile : "owns"
    CompanyProfile ||--o{ Assessment : "subject of"
    Assessment ||--|| Classification : "has"
    Assessment ||--|| AssessmentScope : "has"
    Assessment ||--o{ AssessmentItem : "contains"
    Assessment ||--o{ FrameworkScore : "scored per framework"
    Assessment ||--o{ RiskFinding : "produces"
    Assessment ||--o{ ActionPlanItem : "produces"
    Assessment ||--o{ Report : "generates"
    Assessment ||--o| InterviewSession : "via"
    Assessment }o--o{ Framework : "in scope (frameworkIds)"

    Framework ||--o{ FrameworkMapping : "mapped by"
    UniversalControl ||--o{ FrameworkMapping : "maps to frameworks"
    UniversalControl ||--o{ ControlQuestion : "asks"
    UniversalControl ||--o{ ControlDependency : "depends on"
    UniversalControl ||--o{ ControlLessonMap : "linked to lessons"

    ControlQuestion ||--o{ AssessmentItem : "answered by"
    UniversalControl ||--o{ AssessmentItem : "for control"
    AssessmentItem ||--o{ Evidence : "supported by"
    AssessmentItem ||--o| RemediationTask : "remediated by"

    UniversalControl ||--o{ RiskFinding : "risk on"
    UniversalControl ||--o{ RegulatoryUpdate : "impacted by"

    Organization ||--o{ Vendor : "uses"
    Organization ||--o{ SystemAsset : "operates"
    Assessment ||--o{ RopaEntry : "documents"
    Assessment ||--o{ DataFlowSource : "maps"
    Assessment ||--o{ DataFlowStorage : "maps"
    Assessment ||--o{ DomainAssessment : "includes"
    Assessment ||--o| MaturityResult : "rates"

    Organization ||--o{ GeneratedPolicy : "owns"
    Organization ||--o{ BenchmarkSnapshot : "contributes (anon)"

    User ||--o{ ClientEngagement : "consultant of"
    Organization ||--o{ ClientEngagement : "client in"
    User ||--o{ TaskAssignment : "assigned"
    RemediationTask }o--|| User : "owned by"

    ApprovalWorkflow ||--o{ ApprovalRequest : "instantiated as"
    ApprovalRequest ||--o{ ApprovalStep : "has steps"

    Organization ||--o{ AuditLog : "logs"
    User ||--o{ Certificate : "earns"
    Organization ||--o{ Course : "academy (free, shared)"
```

## Relationship notes (the important ones)

- **Universal Control Library is the crosswalk hub.** `UniversalControl` →
  `FrameworkMapping` → `Framework` is many-to-many: one control (e.g. *Privacy
  Notice*) maps to DPDP s.5, ISO 27701 6.2, RBI, SEBI. `ControlQuestion`s hang off
  the **universal** control, so they're **answered once**.
- **AssessmentItem** is the answer instance — it references both
  `controlQuestionId` and `universalControlId`. Per-framework scores
  (`FrameworkScore`) are aggregated from a framework's mappings over the shared
  answers → *answer once, score everywhere*.
- **Assessment ↔ Framework** is many-to-many (`Assessment.frameworkIds[]`) — an
  assessment can target DPDP + ISO + RBI at once.
- **Evidence** attaches to `AssessmentItem` (Phase 1 basic; Phase 6 advanced repo).
- **ControlDependency** is a self-relation on `UniversalControl` (prerequisite →
  dependent); drives blocked-flagging + remediation ordering.
- **ActionPlanItem** (Management Action Plan) is generated from gaps; accepting one
  spawns a `RemediationTask` (tracked to closure in the Consultant Workspace).
- **ClientEngagement** links a consultant `User` to a client `Organization`
  (consultant tier; multi-client).
- **ApprovalWorkflow/Request/Step** = maker-checker chains over any target
  (assessment/policy/exception/risk-acceptance).
- **BenchmarkSnapshot** stores only anonymised aggregates (no FK to a specific org).
- **Academy** entities (Course/Module/Lesson/Quiz/Scenario/Term/CaseStudy/
  Assignment/Enrollment/progress/Certificate) are unchanged and shared (free).
