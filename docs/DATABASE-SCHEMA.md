# Database Schema — Dataspace GovernanceOps AI

> Prisma schema for the **new GovernanceOps models** (to be merged into
> `prisma/schema.prisma` during development). PostgreSQL. Existing Academy +
> auth + Organization/User models are kept as-is; back-relations to add on
> `User`/`Organization`/`Course` are listed at the end.
>
> Convention: every tenant-owned model carries `orgId` + `@@index([orgId])`.

```prisma
// ─────────────────────────────────────────────────────────────
// Enums
// ─────────────────────────────────────────────────────────────
enum PlanKey            { free starter professional enterprise consultant }
enum SubscriptionStatus { trialing active past_due canceled }
enum BillingCycle       { monthly annual }

enum FiduciaryRole      { data_fiduciary significant_data_fiduciary data_processor govt_entity exempt }
enum AssessmentStatus   { draft in_progress completed }
enum ItemStatus         { implemented partial not_implemented na }
enum RiskRating         { high med low }
enum RemediationStatus  { open in_progress blocked closed }
enum Priority           { critical high med low }
enum EffortLevel        { low med high }
enum MaturityLevel      { L1_ad_hoc L2_developing L3_managed L4_measured L5_optimized }
enum Criticality        { low med high critical }
enum EvidenceKind       { file link }
enum EvidenceStatus     { pending uploaded verified rejected }
enum PolicyType         { privacy_policy retention consent_notice employee_notice vendor_dpa }
enum Domain             { consent rights breach }
enum ApprovalKind       { assessment policy exception risk_acceptance }
enum ApprovalStatus     { pending approved rejected }
enum RegSource          { dpdp rbi sebi certin iso pci }
enum AssignmentKind     { assessment course task }

// ─────────────────────────────────────────────────────────────
// Billing
// ─────────────────────────────────────────────────────────────
model Plan {
  id           String   @id @default(cuid())
  key          PlanKey  @unique
  name         String
  priceMonthly Int      @default(0) // paise
  priceAnnual  Int      @default(0)
  currency     String   @default("INR")
  seatLimit    Int      @default(1)
  features     Json     // feature flags: { ai:true, governance:true, frameworks:[...], ... }
  subscriptions Subscription[]
}

model Subscription {
  id                     String             @id @default(cuid())
  orgId                  String             @unique
  org                    Organization       @relation(fields: [orgId], references: [id], onDelete: Cascade)
  planKey                PlanKey
  plan                   Plan               @relation(fields: [planKey], references: [key])
  status                 SubscriptionStatus @default(trialing)
  billingCycle           BillingCycle       @default(monthly)
  seatsUsed              Int                @default(1)
  currentPeriodEnd       DateTime?
  razorpaySubscriptionId String?            @unique
  createdAt              DateTime           @default(now())
}

// ─────────────────────────────────────────────────────────────
// Universal Control Library + Framework Engine
// ─────────────────────────────────────────────────────────────
model Framework {
  id          String  @id @default(cuid())
  key         String  @unique // dpdp | iso27001 | iso27701 | rbi_csf | rbi_csoc | sebi | accessibility | vendor_risk
  name        String
  version     String?
  description String?
  isActive    Boolean @default(true)
  planTier    String? // gate: which plan unlocks this framework

  mappings    FrameworkMapping[]
  scores      FrameworkScore[]
  regUpdates  RegulatoryUpdate[]
}

model UniversalControl {
  id                 String   @id @default(cuid())
  code               String   @unique
  category           String
  title              String
  description        String   @db.Text
  riskWeight         Int      @default(1)
  applicabilityRules Json     // evaluated by the rule engine against scope/profile
  evidence           String?  @db.Text
  owner              String?
  department         String?
  frequency          String?

  questions    ControlQuestion[]
  mappings     FrameworkMapping[]
  dependsOn    ControlDependency[] @relation("control")
  dependedOnBy ControlDependency[] @relation("dependsOn")
  items        AssessmentItem[]
  risks        RiskFinding[]
  lessonMaps   ControlLessonMap[]
  regUpdates   RegulatoryUpdate[]

  @@index([category])
}

model FrameworkMapping {
  id                 String           @id @default(cuid())
  universalControlId String
  control            UniversalControl @relation(fields: [universalControlId], references: [id], onDelete: Cascade)
  frameworkId        String
  framework          Framework        @relation(fields: [frameworkId], references: [id], onDelete: Cascade)
  reference          String           // e.g. "DPDP s.5", "ISO 27701 6.2"
  weight             Int              @default(1)
  penaltyExposure    String?

  @@unique([universalControlId, frameworkId])
  @@index([frameworkId])
}

model ControlQuestion {
  id                 String           @id @default(cuid())
  universalControlId String
  control            UniversalControl @relation(fields: [universalControlId], references: [id], onDelete: Cascade)
  text               String           @db.Text
  helpText           String?          @db.Text
  evidenceRequired   Boolean          @default(false)
  order              Int              @default(0)

  items AssessmentItem[]

  @@index([universalControlId])
}

model ControlDependency {
  id                 String           @id @default(cuid())
  universalControlId String
  control            UniversalControl @relation("control", fields: [universalControlId], references: [id], onDelete: Cascade)
  dependsOnControlId String
  dependsOn          UniversalControl @relation("dependsOn", fields: [dependsOnControlId], references: [id], onDelete: Cascade)

  @@unique([universalControlId, dependsOnControlId])
}

// gap → training deep link (Phase 5)
model ControlLessonMap {
  id                 String           @id @default(cuid())
  universalControlId String
  control            UniversalControl @relation(fields: [universalControlId], references: [id], onDelete: Cascade)
  lessonId           String
  @@index([universalControlId])
}

// ─────────────────────────────────────────────────────────────
// Assessment Engine
// ─────────────────────────────────────────────────────────────
model CompanyProfile {
  id                  String   @id @default(cuid())
  orgId               String
  org                 Organization @relation(fields: [orgId], references: [id], onDelete: Cascade)
  name                String
  industrySector      String
  businessNature      String?
  registeredOffice    String?
  employeeBand        String?
  revenueBand         String?
  website             String?
  rbiRegulated        Boolean  @default(false)
  sebiRegulated       Boolean  @default(false)
  irdaiRegulated      Boolean  @default(false)
  telecom             Boolean  @default(false)
  healthcare          Boolean  @default(false)
  govtEntity          Boolean  @default(false)
  customerType        String   @default("B2C") // B2C | B2B | both
  dataSubjectCategories String[]
  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt

  assessments Assessment[]
  @@index([orgId])
}

model Assessment {
  id               String           @id @default(cuid())
  orgId            String
  org              Organization     @relation(fields: [orgId], references: [id], onDelete: Cascade)
  companyProfileId String
  companyProfile   CompanyProfile   @relation(fields: [companyProfileId], references: [id], onDelete: Cascade)
  frameworkIds     String[]         // 1+ frameworks in scope
  status           AssessmentStatus @default(in_progress)
  overallScore     Int              @default(0)
  readinessScore   Int              @default(0)
  maturityLevel    MaturityLevel    @default(L1_ad_hoc)
  estimatedDays    Int?
  effortLevel      EffortLevel?
  budgetBand       String?
  blockedCount     Int              @default(0)
  executiveSummary String?          @db.Text // AI (nullable, rule-only safe)
  roadmap          Json?            // AI
  createdAt        DateTime         @default(now())
  completedAt      DateTime?

  classification  Classification?
  scope           AssessmentScope?
  items           AssessmentItem[]
  frameworkScores FrameworkScore[]
  risks           RiskFinding[]
  actionPlan      ActionPlanItem[]
  reports         Report[]
  interview       InterviewSession?
  ropa            RopaEntry[]
  dataSources     DataFlowSource[]
  dataStorage     DataFlowStorage[]
  domains         DomainAssessment[]
  maturity        MaturityResult?

  @@index([orgId])
  @@index([companyProfileId])
}

model Classification {
  id           String        @id @default(cuid())
  assessmentId String        @unique
  assessment   Assessment    @relation(fields: [assessmentId], references: [id], onDelete: Cascade)
  role         FiduciaryRole
  rationale    String        @db.Text
}

model FrameworkScore {
  id            String        @id @default(cuid())
  assessmentId  String
  assessment    Assessment    @relation(fields: [assessmentId], references: [id], onDelete: Cascade)
  frameworkId   String
  framework     Framework     @relation(fields: [frameworkId], references: [id], onDelete: Cascade)
  score         Int           @default(0)
  maturityLevel MaturityLevel @default(L1_ad_hoc)

  @@unique([assessmentId, frameworkId])
}

model AssessmentScope {
  id                  String     @id @default(cuid())
  assessmentId        String     @unique
  assessment          Assessment @relation(fields: [assessmentId], references: [id], onDelete: Cascade)
  departments         String[]
  dataCategories      String[]
  processingActivities String[]
  thirdPartyTypes     String[]
}

model AssessmentItem {
  id                 String            @id @default(cuid())
  assessmentId       String
  assessment         Assessment        @relation(fields: [assessmentId], references: [id], onDelete: Cascade)
  universalControlId String
  control            UniversalControl  @relation(fields: [universalControlId], references: [id])
  controlQuestionId  String
  question           ControlQuestion   @relation(fields: [controlQuestionId], references: [id])
  applicable         Boolean           @default(true)
  applicabilityReason String?
  status             ItemStatus        @default(not_implemented)
  score              Int               @default(0)
  riskRating         RiskRating        @default(med)
  riskReason         String?           @db.Text // AI
  guidance           String?           @db.Text // AI
  gapQuestion        String?           @db.Text // AI
  recommendation     String?           @db.Text // AI remediation engine
  priority           Priority?         // AI
  effortLevel        EffortLevel?      // AI
  timelineDays       Int?              // AI
  ownerRole          String?           // AI
  owner              String?
  targetDate         DateTime?
  remediationStatus  RemediationStatus @default(open)
  blocked            Boolean           @default(false)
  notes              String?           @db.Text
  aiGenerated        Boolean           @default(false)
  order              Int               @default(0)

  evidence        Evidence[]
  remediationTask RemediationTask?

  @@index([assessmentId])
  @@index([universalControlId])
}

model Evidence {
  id               String         @id @default(cuid())
  assessmentItemId String
  item             AssessmentItem @relation(fields: [assessmentItemId], references: [id], onDelete: Cascade)
  kind             EvidenceKind
  fileUrl          String?
  url              String?
  fileName         String?
  status           EvidenceStatus @default(pending)
  note             String?
  uploadedBy       String?
  uploadedAt       DateTime       @default(now())

  @@index([assessmentItemId])
}

model RiskFinding {
  id                 String           @id @default(cuid())
  assessmentId       String
  assessment         Assessment       @relation(fields: [assessmentId], references: [id], onDelete: Cascade)
  universalControlId String
  control            UniversalControl @relation(fields: [universalControlId], references: [id])
  riskRating         RiskRating
  likelihood         RiskRating       @default(med) // for heat map
  impact             RiskRating       @default(med) // for heat map
  description        String           @db.Text
  mitigation         String?          @db.Text
  aiGenerated        Boolean          @default(false)

  @@index([assessmentId])
}

model ActionPlanItem {
  id              String     @id @default(cuid())
  assessmentId    String
  assessment      Assessment @relation(fields: [assessmentId], references: [id], onDelete: Cascade)
  priority        Priority
  activity        String     @db.Text
  ownerRole       String?
  dueDate         DateTime?
  sourceControlId String?
  accepted        Boolean    @default(false)
  aiRefined       Boolean    @default(false)

  @@index([assessmentId])
}

model RemediationTask {
  id               String            @id @default(cuid())
  orgId            String
  assessmentItemId String            @unique
  item             AssessmentItem    @relation(fields: [assessmentItemId], references: [id], onDelete: Cascade)
  assignedToUserId String?
  assignedTo       User?             @relation(fields: [assignedToUserId], references: [id], onDelete: SetNull)
  title            String
  description      String?           @db.Text
  priority         Priority          @default(med)
  dueDate          DateTime?
  status           RemediationStatus @default(open)
  closedAt         DateTime?
  evidenceId       String?

  @@index([orgId])
}

model Report {
  id           String     @id @default(cuid())
  assessmentId String
  assessment   Assessment @relation(fields: [assessmentId], references: [id], onDelete: Cascade)
  format       String     // pdf | xlsx | docx
  kind         String     // executive | detailed | ropa | vendor | maturity | heatmap
  generatedAt  DateTime   @default(now())

  @@index([assessmentId])
}

// ─────────────────────────────────────────────────────────────
// AI Engine (additive, nullable, rule-only safe)
// ─────────────────────────────────────────────────────────────
model InterviewSession {
  id           String     @id @default(cuid())
  assessmentId String     @unique
  assessment   Assessment @relation(fields: [assessmentId], references: [id], onDelete: Cascade)
  transcript   Json       @default("[]")
  state        Json       @default("{}")
  status       String     @default("active") // active | completed
  createdAt    DateTime   @default(now())
}

model GeneratedPolicy {
  id          String     @id @default(cuid())
  orgId       String
  org         Organization @relation(fields: [orgId], references: [id], onDelete: Cascade)
  type        PolicyType
  content     String     @db.Text
  format      String     @default("md")
  createdAt   DateTime   @default(now())

  @@index([orgId])
}

// ─────────────────────────────────────────────────────────────
// Governance modules
// ─────────────────────────────────────────────────────────────
model Vendor {
  id              String     @id @default(cuid())
  orgId           String
  org             Organization @relation(fields: [orgId], references: [id], onDelete: Cascade)
  name            String
  type            String?    // cloud | payroll | crm | marketing | outsourcing
  processesPII    Boolean    @default(false)
  dpaSigned       Boolean    @default(false)
  securityAssessed Boolean   @default(false)
  dataLocation    String?
  riskRating      RiskRating @default(med)

  @@index([orgId])
}

model SystemAsset {
  id          String      @id @default(cuid())
  orgId       String
  org         Organization @relation(fields: [orgId], references: [id], onDelete: Cascade)
  name        String
  owner       String?
  dataTypes   String[]
  criticality Criticality @default(med)
  hostingType String?
  vendorId    String?
  notes       String?     @db.Text

  @@index([orgId])
}

model RopaEntry {
  id             String     @id @default(cuid())
  assessmentId   String
  assessment     Assessment @relation(fields: [assessmentId], references: [id], onDelete: Cascade)
  department     String
  dataCategories String[]
  purpose        String     @db.Text
  legalBasis     String?
  retention      String?
  recipients     String[]
  crossBorder    Boolean    @default(false)
  owner          String?

  @@index([assessmentId])
}

model DataFlowSource {
  id             String     @id @default(cuid())
  assessmentId   String
  assessment     Assessment @relation(fields: [assessmentId], references: [id], onDelete: Cascade)
  type           String     // website | app | crm | hrms | erp | email | call_center
  name           String
  dataCategories String[]

  @@index([assessmentId])
}

model DataFlowStorage {
  id           String     @id @default(cuid())
  assessmentId String
  assessment   Assessment @relation(fields: [assessmentId], references: [id], onDelete: Cascade)
  type         String     // aws | azure | gcp | on_prem
  name         String
  location     String?

  @@index([assessmentId])
}

model DomainAssessment {
  id            String        @id @default(cuid())
  assessmentId  String
  assessment    Assessment    @relation(fields: [assessmentId], references: [id], onDelete: Cascade)
  domain        Domain
  responses     Json
  maturityScore Int           @default(0)

  @@unique([assessmentId, domain])
}

model MaturityResult {
  id                   String        @id @default(cuid())
  assessmentId         String        @unique
  assessment           Assessment    @relation(fields: [assessmentId], references: [id], onDelete: Cascade)
  currentLevel         MaturityLevel
  targetLevel          MaturityLevel
  byDimension          Json
  estimatedEffortMonths Int?
}

// ─────────────────────────────────────────────────────────────
// Intelligence (benchmarking, regulatory watch)
// ─────────────────────────────────────────────────────────────
model BenchmarkSnapshot {
  id           String   @id @default(cuid())
  frameworkId  String
  industry     String
  periodKey    String   // e.g. "2026-Q2"
  sampleSize   Int      // k-anonymity: only surfaced when >= threshold
  avgReadiness Int
  p50          Int
  p90          Int

  @@unique([frameworkId, industry, periodKey])
}

model RegulatoryUpdate {
  id                 String     @id @default(cuid())
  frameworkId        String
  framework          Framework  @relation(fields: [frameworkId], references: [id], onDelete: Cascade)
  source             RegSource
  title              String
  summary            String     @db.Text
  publishedAt        DateTime
  status             String     @default("new")
  impactedControls   UniversalControl[]

  @@index([frameworkId])
}

// ─────────────────────────────────────────────────────────────
// Consultant Workspace + Assignments
// ─────────────────────────────────────────────────────────────
model ClientEngagement {
  id               String   @id @default(cuid())
  consultantUserId String
  consultant       User     @relation("consultantEngagements", fields: [consultantUserId], references: [id], onDelete: Cascade)
  clientOrgId      String
  clientOrg        Organization @relation("clientEngagements", fields: [clientOrgId], references: [id], onDelete: Cascade)
  status           String   @default("active")
  createdAt        DateTime @default(now())

  @@unique([consultantUserId, clientOrgId])
}

model TaskAssignment {
  id         String         @id @default(cuid())
  orgId      String
  userId     String
  user       User           @relation(fields: [userId], references: [id], onDelete: Cascade)
  kind       AssignmentKind
  refId      String         // assessmentId | courseId | remediationTaskId
  assignedBy String?
  dueDate    DateTime?
  createdAt  DateTime       @default(now())

  @@index([userId])
  @@index([orgId])
}

// ─────────────────────────────────────────────────────────────
// Workflow & Approval Engine (Enterprise)
// ─────────────────────────────────────────────────────────────
model ApprovalWorkflow {
  id        String       @id @default(cuid())
  orgId     String
  org       Organization @relation(fields: [orgId], references: [id], onDelete: Cascade)
  kind      ApprovalKind
  steps     Json         // ordered [{ order, approverRole }]
  isActive  Boolean      @default(true)

  requests  ApprovalRequest[]
  @@index([orgId])
}

model ApprovalRequest {
  id          String           @id @default(cuid())
  workflowId  String
  workflow    ApprovalWorkflow @relation(fields: [workflowId], references: [id], onDelete: Cascade)
  targetType  String           // assessment | policy | exception | risk_acceptance
  targetId    String
  status      ApprovalStatus   @default(pending)
  currentStep Int              @default(0)
  createdAt   DateTime         @default(now())

  approvalSteps ApprovalStep[]
  @@index([workflowId])
}

model ApprovalStep {
  id            String          @id @default(cuid())
  requestId     String
  request       ApprovalRequest @relation(fields: [requestId], references: [id], onDelete: Cascade)
  order         Int
  approverRole  String?
  approverUserId String?
  decision      ApprovalStatus?
  comment       String?         @db.Text
  decidedAt     DateTime?

  @@index([requestId])
}
```

## Back-relations to add to existing models

```prisma
// model Organization { ... add:
  subscription      Subscription?
  companyProfiles   CompanyProfile[]
  assessments       Assessment[]
  vendors           Vendor[]
  systemAssets      SystemAsset[]
  generatedPolicies GeneratedPolicy[]
  approvalWorkflows ApprovalWorkflow[]
  clientEngagements ClientEngagement[] @relation("clientEngagements")
  remediationTasks  RemediationTask[]  // via orgId (no FK needed if scalar)

// model User { ... add:
  remediationTasks      RemediationTask[]
  taskAssignments       TaskAssignment[]
  consultantEngagements ClientEngagement[] @relation("consultantEngagements")
}
```

## Migration notes
- All additive — no existing tables altered destructively.
- Apply via `prisma db push` (dev) then `prisma migrate` for prod.
- Seed order: Framework(dpdp) → UniversalControl + ControlQuestion (from xlsx) →
  FrameworkMapping(dpdp) → ControlDependency → Plan rows → catalogs.
- `RemediationTask.orgId` / `TaskAssignment.orgId` kept as scalar tenant keys
  (indexed) for simple scoping; promote to FK relations if needed.
