-- Initial schema migration
-- Generated: 2026-07-15

-- ?????????????????????????????????????????????????????????????
-- Enums
-- ?????????????????????????????????????????????????????????????
CREATE TYPE "Role" AS ENUM ('VISITOR', 'MEMBER', 'CONSULTANT', 'ADMIN', 'SUPER_ADMIN', 'STORE_MANAGER', 'EXTERNAL_AUDITOR');
CREATE TYPE "Locale" AS ENUM ('en', 'hi');
CREATE TYPE "AssessmentDomain" AS ENUM ('consent', 'rights', 'breach');
CREATE TYPE "AssessmentStatus" AS ENUM ('in_progress', 'submitted', 'approved', 'rejected');
CREATE TYPE "ItemStatus" AS ENUM ('not_implemented', 'partially_implemented', 'implemented', 'na');
CREATE TYPE "RiskRating" AS ENUM ('low', 'med', 'high', 'critical');
CREATE TYPE "Priority" AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE "EffortLevel" AS ENUM ('S', 'M', 'L', 'XL');
CREATE TYPE "RemediationStatus" AS ENUM ('open', 'in_progress', 'done', 'blocked');
CREATE TYPE "EvidenceKind" AS ENUM ('document', 'screenshot', 'url', 'screenshot_evidence');
CREATE TYPE "EvidenceStatus" AS ENUM ('pending', 'approved', 'rejected', 'uploaded');
CREATE TYPE "MaturityLevel" AS ENUM ('L1_ad_hoc', 'L2_defined', 'L3_established', 'L4_measured', 'L5_optimized');
CREATE TYPE "ApprovalKind" AS ENUM ('assessment', 'policy', 'exception', 'risk_acceptance');
CREATE TYPE "ApprovalStatus" AS ENUM ('pending', 'approved', 'rejected');

-- ?????????????????????????????????????????????????????????????
-- Identity & Orgs
-- ?????????????????????????????????????????????????????????????
CREATE TABLE "Organization" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  "billingEmail" TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE "User" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT,
  email TEXT UNIQUE NOT NULL,
  "passwordHash" TEXT,
  role "Role" NOT NULL DEFAULT 'MEMBER',
  "orgId" TEXT,
  locale "Locale" NOT NULL DEFAULT 'en',
  "themePref" TEXT NOT NULL DEFAULT 'light',
  "layoutPref" TEXT NOT NULL DEFAULT 'cards',
  "emailVerified" TIMESTAMP,
  "consentAt" TIMESTAMP,
  "consultantMaxClients" INT,
  "storeLocationId" TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE SET NULL
);

CREATE INDEX idx_user_org ON "User"("orgId");
CREATE INDEX idx_user_email ON "User"(email);

CREATE TABLE "Account" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" TEXT NOT NULL,
  type TEXT NOT NULL,
  provider TEXT NOT NULL,
  "providerAccountId" TEXT NOT NULL,
  "refresh_token" TEXT,
  "access_token" TEXT,
  "expires_at" INT,
  "token_type" TEXT,
  scope TEXT,
  "id_token" TEXT,
  "session_state" TEXT,

  CONSTRAINT fk_account_user FOREIGN KEY ("userId") REFERENCES "User"(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX idx_account_provider ON "Account"(provider, "providerAccountId");

CREATE TABLE "Session" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "sessionToken" TEXT UNIQUE NOT NULL,
  "userId" TEXT NOT NULL,
  expires TIMESTAMP NOT NULL,

  CONSTRAINT fk_session_user FOREIGN KEY ("userId") REFERENCES "User"(id) ON DELETE CASCADE
);

CREATE TABLE "VerificationToken" (
  identifier TEXT NOT NULL,
  token TEXT UNIQUE NOT NULL,
  expires TIMESTAMP NOT NULL,

  CONSTRAINT pk_verification_token PRIMARY KEY (identifier, token)
);

-- ?????????????????????????????????????????????????????????????
-- Consent & Audit
-- ?????????????????????????????????????????????????????????????
CREATE TABLE "ConsentRecord" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" TEXT NOT NULL,
  kind TEXT NOT NULL,
  status TEXT NOT NULL,
  purpose TEXT NOT NULL,
  basis TEXT NOT NULL,
  scope TEXT,
  source TEXT,
  "givenAt" TIMESTAMP,
  "withdrawnAt" TIMESTAMP,
  "expiresAt" TIMESTAMP,
  evidence TEXT,
  meta JSONB,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_consent_user FOREIGN KEY ("userId") REFERENCES "User"(id) ON DELETE CASCADE
);

CREATE INDEX idx_consent_user_kind ON "ConsentRecord"("userId", kind);
CREATE INDEX idx_consent_user_status ON "ConsentRecord"("userId", status);

CREATE TABLE "AuditLog" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "actorId" TEXT,
  action TEXT NOT NULL,
  target TEXT,
  meta JSONB,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_audit_user FOREIGN KEY ("actorId") REFERENCES "User"(id) ON DELETE SET NULL
);

CREATE INDEX idx_audit_actor ON "AuditLog"("actorId");
CREATE INDEX idx_audit_action ON "AuditLog"(action);
CREATE INDEX idx_audit_created ON "AuditLog"("createdAt");

-- ?????????????????????????????????????????????????????????????
-- Auditor Scope & Findings
-- ?????????????????????????????????????????????????????????????
CREATE TABLE "AuditorScope" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" TEXT NOT NULL,
  "orgId" TEXT NOT NULL,
  framework TEXT NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_auditor_scope_user FOREIGN KEY ("userId") REFERENCES "User"(id) ON DELETE CASCADE,
  CONSTRAINT fk_auditor_scope_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX idx_auditor_scope_user_fw ON "AuditorScope"("userId", framework);
CREATE INDEX idx_auditor_scope_org_fw ON "AuditorScope"("orgId", framework);

CREATE TABLE "AuditFinding" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  framework TEXT NOT NULL,
  "controlCode" TEXT,
  "authorId" TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'medium',
  status TEXT NOT NULL DEFAULT 'open',
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_finding_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE,
  CONSTRAINT fk_finding_author FOREIGN KEY ("authorId") REFERENCES "User"(id) ON DELETE CASCADE
);

CREATE INDEX idx_finding_org_fw ON "AuditFinding"("orgId", framework);
CREATE INDEX idx_finding_author ON "AuditFinding"("authorId");

-- ?????????????????????????????????????????????????????????????
-- GovernanceOps
-- ?????????????????????????????????????????????????????????????
CREATE TABLE "CompanyProfile" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  name TEXT NOT NULL,
  industry TEXT,
  size TEXT,
  geos TEXT[],
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_profile_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE
);

CREATE INDEX idx_profile_org ON "CompanyProfile"("orgId");

CREATE TABLE "Assessment" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  "companyProfileId" TEXT NOT NULL,
  "frameworkIds" TEXT[] NOT NULL,
  status "AssessmentStatus" NOT NULL DEFAULT 'in_progress',
  "overallScore" INT NOT NULL DEFAULT 0,
  "readinessScore" INT NOT NULL DEFAULT 0,
  "maturityLevel" "MaturityLevel" NOT NULL DEFAULT 'L1_ad_hoc',
  "estimatedDays" INT,
  "effortLevel" "EffortLevel",
  "budgetBand" TEXT,
  "blockedCount" INT NOT NULL DEFAULT 0,
  "executiveSummary" TEXT,
  roadmap JSONB,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
  "completedAt" TIMESTAMP,

  CONSTRAINT fk_assessment_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE,
  CONSTRAINT fk_assessment_profile FOREIGN KEY ("companyProfileId") REFERENCES "CompanyProfile"(id) ON DELETE CASCADE
);

CREATE INDEX idx_assessment_org ON "Assessment"("orgId");
CREATE INDEX idx_assessment_profile ON "Assessment"("companyProfileId");

CREATE TABLE "Classification" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "assessmentId" TEXT UNIQUE NOT NULL,
  "systemNature" TEXT NOT NULL,
  "dataNature" TEXT NOT NULL,
  sector TEXT NOT NULL,
  employees INT NOT NULL,
  "turnoverBand" TEXT NOT NULL,
  "processingScale" TEXT NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_classification_assessment FOREIGN KEY ("assessmentId") REFERENCES "Assessment"(id) ON DELETE CASCADE
);

CREATE TABLE "AssessmentScope" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "assessmentId" TEXT UNIQUE NOT NULL,
  "consentMgmt" BOOLEAN NOT NULL DEFAULT false,
  dpr BOOLEAN NOT NULL DEFAULT false,
  "dataMap" BOOLEAN NOT NULL DEFAULT false,
  dpia BOOLEAN NOT NULL DEFAULT false,
  sdf BOOLEAN NOT NULL DEFAULT false,
  regions TEXT[],
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_scope_assessment FOREIGN KEY ("assessmentId") REFERENCES "Assessment"(id) ON DELETE CASCADE
);

CREATE TABLE "AssessmentItem" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "assessmentId" TEXT NOT NULL,
  "universalControlId" TEXT NOT NULL,
  "controlQuestionId" TEXT NOT NULL,
  applicable BOOLEAN NOT NULL DEFAULT true,
  "applicabilityReason" TEXT,
  status "ItemStatus" NOT NULL DEFAULT 'not_implemented',
  score INT NOT NULL DEFAULT 0,
  "riskRating" "RiskRating" NOT NULL DEFAULT 'med',
  "riskReason" TEXT,
  guidance TEXT,
  "gapQuestion" TEXT,
  recommendation TEXT,
  priority "Priority",
  "effortLevel" "EffortLevel",
  "timelineDays" INT,
  "ownerRole" TEXT,
  "owner" TEXT,
  "targetDate" TIMESTAMP,
  "remediationStatus" "RemediationStatus" NOT NULL DEFAULT 'open',
  blocked BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  "aiGenerated" BOOLEAN NOT NULL DEFAULT false,
  "order" INT NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_item_assessment FOREIGN KEY ("assessmentId") REFERENCES "Assessment"(id) ON DELETE CASCADE
);

CREATE INDEX idx_item_assessment ON "AssessmentItem"("assessmentId");
CREATE INDEX idx_item_control ON "AssessmentItem"("universalControlId");

CREATE TABLE "DomainAssessment" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "assessmentId" TEXT NOT NULL,
  domain "AssessmentDomain" NOT NULL,
  responses JSONB NOT NULL,
  "maturityScore" INT NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_domain_assessment FOREIGN KEY ("assessmentId") REFERENCES "Assessment"(id) ON DELETE CASCADE,
  CONSTRAINT uq_domain_assessment UNIQUE ("assessmentId", domain)
);

-- Framework scores
CREATE TABLE "FrameworkScore" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "assessmentId" TEXT NOT NULL,
  framework TEXT NOT NULL,
  score INT NOT NULL DEFAULT 0,
  "itemCount" INT NOT NULL DEFAULT 0,
  "passCount" INT NOT NULL DEFAULT 0,
  "failCount" INT NOT NULL DEFAULT 0,
  "naCount" INT NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_score_assessment FOREIGN KEY ("assessmentId") REFERENCES "Assessment"(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX idx_score_assessment_fw ON "FrameworkScore"("assessmentId", framework);

-- Evidence
CREATE TABLE "Evidence" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "assessmentItemId" TEXT NOT NULL,
  kind "EvidenceKind" NOT NULL,
  "fileUrl" TEXT,
  url TEXT,
  "fileName" TEXT,
  status "EvidenceStatus" NOT NULL DEFAULT 'pending',
  note TEXT,
  "uploadedBy" TEXT,
  source TEXT NOT NULL DEFAULT 'manual',
  "uploadedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_evidence_item FOREIGN KEY ("assessmentItemId") REFERENCES "AssessmentItem"(id) ON DELETE CASCADE
);

CREATE INDEX idx_evidence_item ON "Evidence"("assessmentItemId");

-- Risk findings
CREATE TABLE "RiskFinding" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "assessmentId" TEXT NOT NULL,
  "controlCode" TEXT NOT NULL,
  severity TEXT NOT NULL,
  likelihood TEXT NOT NULL,
  score INT NOT NULL,
  "residualScore" INT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  mitigation TEXT,
  "owner" TEXT,
  "dueDate" TIMESTAMP,
  status TEXT NOT NULL DEFAULT 'open',
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_risk_assessment FOREIGN KEY ("assessmentId") REFERENCES "Assessment"(id) ON DELETE CASCADE
);

CREATE INDEX idx_risk_assessment_severity ON "RiskFinding"("assessmentId", severity);

-- Action plan
CREATE TABLE "ActionPlanItem" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "assessmentId" TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  priority TEXT NOT NULL,
  effort TEXT,
  timeline TEXT,
  "owner" TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_action_assessment FOREIGN KEY ("assessmentId") REFERENCES "Assessment"(id) ON DELETE CASCADE
);

CREATE INDEX idx_action_assessment ON "ActionPlanItem"("assessmentId");

-- Remediation tasks
CREATE TABLE "RemediationTask" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "assessmentItemId" TEXT UNIQUE NOT NULL,
  "ownerUserId" TEXT,
  priority "Priority",
  "dueDate" TIMESTAMP,
  status "RemediationStatus" NOT NULL DEFAULT 'open',
  note TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_remediation_item FOREIGN KEY ("assessmentItemId") REFERENCES "AssessmentItem"(id) ON DELETE CASCADE,
  CONSTRAINT fk_remediation_user FOREIGN KEY ("ownerUserId") REFERENCES "User"(id)
);

-- Reports
CREATE TABLE "Report" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "assessmentId" TEXT NOT NULL,
  kind TEXT NOT NULL,
  format TEXT NOT NULL,
  url TEXT,
  "generatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_report_assessment FOREIGN KEY ("assessmentId") REFERENCES "Assessment"(id) ON DELETE CASCADE
);

CREATE INDEX idx_report_assessment ON "Report"("assessmentId");

-- Interview session
CREATE TABLE "InterviewSession" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "assessmentId" TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  "startedAt" TIMESTAMP,
  "completedAt" TIMESTAMP,
  responses JSONB,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_interview_assessment FOREIGN KEY ("assessmentId") REFERENCES "Assessment"(id) ON DELETE CASCADE
);

-- ROPA
CREATE TABLE "RopaEntry" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "assessmentId" TEXT NOT NULL,
  purpose TEXT NOT NULL,
  "dataCategories" TEXT[] NOT NULL,
  "lawfulBasis" TEXT NOT NULL,
  retention TEXT,
  recipients TEXT[],
  transfers TEXT[],
  safeguards TEXT,
  "dpoNotified" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_ropa_assessment FOREIGN KEY ("assessmentId") REFERENCES "Assessment"(id) ON DELETE CASCADE
);

CREATE INDEX idx_ropa_assessment ON "RopaEntry"("assessmentId");

-- Data flow
CREATE TABLE "DataFlowSource" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "assessmentId" TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  origin TEXT,
  systems TEXT[],
  "dataTypes" TEXT[],
  volume TEXT,
  "lawfulBasis" TEXT,
  "dpiaRequired" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_source_assessment FOREIGN KEY ("assessmentId") REFERENCES "Assessment"(id) ON DELETE CASCADE
);

CREATE TABLE "DataFlowStorage" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "assessmentId" TEXT NOT NULL,
  name TEXT NOT NULL,
  location TEXT NOT NULL,
  encryption TEXT,
  retention TEXT,
  "backupPolicy" TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_storage_assessment FOREIGN KEY ("assessmentId") REFERENCES "Assessment"(id) ON DELETE CASCADE
);

CREATE INDEX idx_source_assessment ON "DataFlowSource"("assessmentId");
CREATE INDEX idx_storage_assessment ON "DataFlowStorage"("assessmentId");

-- Maturity
CREATE TABLE "MaturityResult" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "assessmentId" TEXT UNIQUE NOT NULL,
  "currentLevel" "MaturityLevel" NOT NULL,
  "targetLevel" "MaturityLevel" NOT NULL,
  "byDimension" JSONB NOT NULL,
  "estimatedEffortMonths" INT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_maturity_assessment FOREIGN KEY ("assessmentId") REFERENCES "Assessment"(id) ON DELETE CASCADE
);

-- ?????????????????????????????????????????????????????????????
-- Regulatory Watch
-- ?????????????????????????????????????????????????????????????
CREATE TABLE "RegulatoryUpdate" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  impact TEXT NOT NULL DEFAULT 'informational',
  controls TEXT[],
  "publishedAt" TIMESTAMP NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now()
);

CREATE INDEX idx_reg_source_impact ON "RegulatoryUpdate"(source, impact);

CREATE TABLE "RegulatoryUpdateAck" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  "regulatoryUpdateId" TEXT NOT NULL,
  acknowledged BOOLEAN NOT NULL DEFAULT false,
  "acknowledgedAt" TIMESTAMP,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_regack_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE,
  CONSTRAINT uq_regack_org_update UNIQUE ("orgId", "regulatoryUpdateId")
);

-- ?????????????????????????????????????????????????????????????
-- Governance
-- ?????????????????????????????????????????????????????????????
CREATE TABLE "GeneratedPolicy" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  title TEXT NOT NULL,
  kind TEXT NOT NULL,
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_policy_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE
);

CREATE TABLE "Vendor" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  name TEXT NOT NULL,
  nature TEXT,
  "dpiaStatus" TEXT,
  "dpaSigned" BOOLEAN NOT NULL DEFAULT false,
  "dpaUrl" TEXT,
  "auditStatus" TEXT,
  "riskRating" TEXT,
  "reviewDue" TIMESTAMP,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_vendor_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE
);

CREATE TABLE "SystemAsset" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  "owner" TEXT,
  "dataTypes" TEXT[],
  encryption TEXT,
  "accessModel" TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_asset_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE
);

-- ?????????????????????????????????????????????????????????????
-- Incident Management
-- ?????????????????????????????????????????????????????????????
CREATE TABLE "Incident" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  title TEXT NOT NULL,
  severity TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  "affectedData" TEXT,
  "reportedAt" TIMESTAMP NOT NULL DEFAULT now(),
  "notifiedDpo" BOOLEAN NOT NULL DEFAULT false,
  "notifiedAuth" BOOLEAN NOT NULL DEFAULT false,
  "regulator72h" BOOLEAN NOT NULL DEFAULT false,
  "rootCause" TEXT,
  remediation TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  "resolvedAt" TIMESTAMP,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_incident_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE
);

CREATE INDEX idx_incident_org_severity ON "Incident"("orgId", severity);

-- ?????????????????????????????????????????????????????????????
-- Approvals
-- ?????????????????????????????????????????????????????????????
CREATE TABLE "ApprovalWorkflow" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  kind "ApprovalKind" NOT NULL,
  "subjectId" TEXT NOT NULL,
  "subjectType" TEXT NOT NULL,
  status "ApprovalStatus" NOT NULL DEFAULT 'pending',
  "requestedBy" TEXT NOT NULL,
  approvers JSONB NOT NULL,
  decision TEXT,
  comment TEXT,
  "decidedAt" TIMESTAMP,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_approval_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE
);

CREATE INDEX idx_approval_org_status ON "ApprovalWorkflow"("orgId", status);

-- ?????????????????????????????????????????????????????????????
-- Intelligence
-- ?????????????????????????????????????????????????????????????
CREATE TABLE "BenchmarkSnapshot" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "frameworkId" TEXT NOT NULL,
  industry TEXT NOT NULL,
  "periodKey" TEXT NOT NULL,
  "sampleSize" INT NOT NULL,
  "meanScore" DOUBLE PRECISION NOT NULL,
  p25 DOUBLE PRECISION NOT NULL,
  p50 DOUBLE PRECISION NOT NULL,
  p75 DOUBLE PRECISION NOT NULL,
  percentile INT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT uq_benchmark UNIQUE ("frameworkId", industry, "periodKey")
);

CREATE TABLE "TrustScoreHistory" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  score INT NOT NULL,
  readiness INT NOT NULL,
  trend TEXT NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now()
);

CREATE INDEX idx_trust_org_created ON "TrustScoreHistory"("orgId", "createdAt");

CREATE TABLE "ActivityEvent" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  type TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now()
);

CREATE INDEX idx_activity_org_created ON "ActivityEvent"("orgId", "createdAt");

-- ?????????????????????????????????????????????????????????????
-- Person, Family, Child (DPR)
-- ?????????????????????????????????????????????????????????????
CREATE TABLE "Person" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  role TEXT NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_person_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE
);

CREATE TABLE "ChildProfile" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  "personId" TEXT NOT NULL,
  "ageBand" TEXT NOT NULL,
  guardian TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_child_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE,
  CONSTRAINT fk_child_person FOREIGN KEY ("personId") REFERENCES "Person"(id) ON DELETE CASCADE
);

CREATE TABLE "DPR" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  "personId" TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  verified BOOLEAN NOT NULL DEFAULT false,
  note TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_dpr_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE,
  CONSTRAINT fk_dpr_person FOREIGN KEY ("personId") REFERENCES "Person"(id) ON DELETE CASCADE
);

CREATE INDEX idx_dpr_org_status ON "DPR"("orgId", status);

CREATE TABLE "DPRItem" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "dprId" TEXT NOT NULL,
  "requestType" TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  "resolvedAt" TIMESTAMP,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_dpr_item FOREIGN KEY ("dprId") REFERENCES "DPR"(id) ON DELETE CASCADE
);

CREATE INDEX idx_dpr_item ON "DPRItem"("dprId");

CREATE TABLE "Notice" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  kind TEXT NOT NULL,
  content TEXT NOT NULL,
  version TEXT NOT NULL,
  "publishedAt" TIMESTAMP,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_notice_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE
);

-- ?????????????????????????????????????????????????????????????
-- Billing
-- ?????????????????????????????????????????????????????????????
CREATE TABLE "Subscription" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT UNIQUE NOT NULL,
  "planKey" TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  "razorpaySubId" TEXT,
  "currentPeriodEnd" TIMESTAMP,
  seats INT NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_sub_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE
);

CREATE TABLE "Payment" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  "subscriptionId" TEXT,
  "razorpayPaymentId" TEXT UNIQUE NOT NULL,
  amount INT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL,
  "invoiceId" TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_payment_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE
);

CREATE INDEX idx_payment_org ON "Payment"("orgId");

-- ?????????????????????????????????????????????????????????????
-- Consultant Engagement
-- ?????????????????????????????????????????????????????????????
CREATE TABLE "ClientEngagement" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "consultantId" TEXT NOT NULL,
  "clientOrgId" TEXT NOT NULL,
  "frameworkIds" TEXT[] NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_engagement_consultant FOREIGN KEY ("consultantId") REFERENCES "User"(id) ON DELETE CASCADE,
  CONSTRAINT fk_engagement_client FOREIGN KEY ("clientOrgId") REFERENCES "Organization"(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX idx_engagement_pair ON "ClientEngagement"("consultantId", "clientOrgId");

-- ?????????????????????????????????????????????????????????????
-- Store & Franchise
-- ?????????????????????????????????????????????????????????????
CREATE TABLE "StoreLocation" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  name TEXT NOT NULL,
  address TEXT,
  city TEXT,
  state TEXT,
  pincode TEXT,
  "managerId" TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_store_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE
);

CREATE INDEX idx_store_org ON "StoreLocation"("orgId");

-- ?????????????????????????????????????????????????????????????
-- SEBI CSCRF
-- ?????????????????????????????????????????????????????????????
CREATE TABLE "SebiPolicyDocument" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "orgId" TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  version TEXT NOT NULL,
  content TEXT NOT NULL,
  "approvedBy" TEXT,
  "approvedAt" TIMESTAMP,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_sebi_org FOREIGN KEY ("orgId") REFERENCES "Organization"(id) ON DELETE CASCADE
);

CREATE INDEX idx_sebi_org ON "SebiPolicyDocument"("orgId");

-- ?????????????????????????????????????????????????????????????
-- ISO 27001
-- ?????????????????????????????????????????????????????????????
CREATE TABLE "IsoControl" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  guidance TEXT,
  version TEXT NOT NULL DEFAULT '2022',
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE "SoaSnapshot" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "assessmentId" TEXT NOT NULL,
  "controlCode" TEXT NOT NULL,
  applicable BOOLEAN NOT NULL,
  justification TEXT,
  "controlType" TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),

  CONSTRAINT fk_soa_assessment FOREIGN KEY ("assessmentId") REFERENCES "Assessment"(id) ON DELETE CASCADE,
  CONSTRAINT fk_soa_control FOREIGN KEY ("controlCode") REFERENCES "IsoControl"(code),
  CONSTRAINT uq_soa UNIQUE ("assessmentId", "controlCode")
);

CREATE TABLE "IsoEvidence" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  "assessmentId" TEXT NOT NULL,
  "controlCode" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "fileUrl" TEXT NOT NULL,
  "uploadedBy" TEXT,
  "uploadedAt" TIMESTAMP NOT NULL DEFAULT now()
);

-- ?????????????????????????????????????????????????????????????
-- Composite indexes for common query patterns
-- ?????????????????????????????????????????????????????????????
CREATE INDEX idx_assessment_org_status ON "Assessment"("orgId", status);
CREATE INDEX idx_assessment_item_order ON "AssessmentItem"("assessmentId", "order");
CREATE INDEX idx_domain_assessment_updated ON "DomainAssessment"("assessmentId", "updatedAt");
CREATE INDEX idx_risk_finding_status ON "RiskFinding"("assessmentId", status);
CREATE INDEX idx_risk_finding_control ON "RiskFinding"("controlCode");
CREATE INDEX idx_action_plan_status ON "ActionPlanItem"("assessmentId", status);
CREATE INDEX idx_evidence_item_status ON "Evidence"("assessmentItemId", status);
CREATE INDEX idx_remediation_user_status ON "RemediationTask"("ownerUserId", status);
CREATE INDEX idx_person_org_role ON "Person"("orgId", role);
CREATE INDEX idx_dpr_org_person ON "DPR"("orgId", "personId");
CREATE INDEX idx_dpr_item_status ON "DPRItem"("dprId", status);
CREATE INDEX idx_store_org_manager ON "StoreLocation"("orgId", "managerId");
CREATE INDEX idx_client_engagement_consultant ON "ClientEngagement"("consultantId", status);
CREATE INDEX idx_client_engagement_client ON "ClientEngagement"("clientOrgId", status);
