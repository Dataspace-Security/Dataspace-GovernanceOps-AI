// Rule-based SEBI CSCRF document skeletons (the fallback when AI is off). These
// are structural drafts grounded in the CSCRF function families (Governance,
// Identify, Protect, Detect, Respond, Recover, Evolve) — they deliberately do NOT
// quote specific clause numbers or penalties (never fabricated). `{company}` is
// substituted at generation time.

export type SebiPolicyType =
  | "cyber_resilience_policy"
  | "ccmp"
  | "vapt_policy"
  | "incident_response"
  | "access_control"
  | "audit_policy";

export const SEBI_POLICY_TITLES: Record<SebiPolicyType, string> = {
  cyber_resilience_policy: "Cyber Security & Cyber Resilience Policy",
  ccmp: "Cyber Crisis Management Plan (CCMP)",
  vapt_policy: "VAPT Policy",
  incident_response: "Incident Response & Recovery Plan",
  access_control: "Access Control Policy",
  audit_policy: "Audit Policy",
};

const T: Record<SebiPolicyType, string> = {
  cyber_resilience_policy: `# Cyber Security & Cyber Resilience Policy — {company}

## 1. Purpose & scope
This policy establishes {company}'s cyber security and cyber resilience posture under the SEBI Cyber Security and Cyber Resilience Framework (CSCRF), covering all critical and non-critical IT/OT/IS systems.

## 2. Governance (GV)
The Board / Partners / Proprietor approve this policy; a Designated Officer and the IT Committee for REs oversee implementation. Roles, responsibilities and the cybersecurity budget are defined and reviewed at least annually.

## 3. Identify (ID)
Critical systems and assets are inventoried, classified by criticality, and assessed for cyber risk.

## 4. Protect (PR)
Access control, data security, secure configuration, awareness training and supply-chain/SBOM controls are applied commensurate with risk.

## 5. Detect (DE)
Continuous monitoring and a Security Operations Centre provide detection of anomalies and incidents.

## 6. Respond & Recover (RS / RC)
Incident response and recovery plans (see the CCMP) define containment, reporting (including to CERT-In/SEBI as applicable) and restoration.

## 7. Evolve (EV)
Lessons learned, threat intelligence and audit findings feed continual improvement.

## 8. Review
This policy is reviewed at least annually and on material change.

Disclaimer: This is a generated draft, not legal advice.`,

  ccmp: `# Cyber Crisis Management Plan (CCMP) — {company}

## 1. Objective
To prepare {company} to detect, respond to, contain and recover from cyber crises, aligned with the national CCMP of CERT-In and SEBI CSCRF.

## 2. Crisis classification
Define severity tiers and the triggers that escalate an incident to a crisis.

## 3. Crisis management team
Roles, contacts and decision authority (Designated Officer, CISO, IT Committee for REs, Board liaison).

## 4. Response phases
Detection → Activation → Containment → Eradication → Recovery → Post-crisis review.

## 5. Reporting
Statutory reporting timelines to CERT-In and SEBI; internal and external communication protocol.

## 6. Testing
The plan is tested through drills/table-top exercises on a defined cadence; results are recorded.

Disclaimer: This is a generated draft, not legal advice.`,

  vapt_policy: `# VAPT Policy — {company}

## 1. Purpose
To govern Vulnerability Assessment & Penetration Testing (VAPT) of {company}'s systems under SEBI CSCRF.

## 2. Scope & cadence
Critical systems and internet-facing infrastructure are tested at the prescribed frequency by a CERT-In empanelled auditor; scope includes infrastructure, applications and cloud.

## 3. Process
Scoping → testing → reporting → closure of findings within statutory timelines → revalidation.

## 4. Roles
The Designated Officer owns the programme; the IT Committee for REs reviews results; the MD/CEO declaration accompanies the report where required.

## 5. Records
Reports, closure evidence and revalidation are retained for audit.

Disclaimer: This is a generated draft, not legal advice.`,

  incident_response: `# Incident Response & Recovery Plan — {company}

## 1. Purpose
To define how {company} detects, responds to and recovers from cyber security incidents (CSCRF Respond & Recover).

## 2. Detection & triage
Sources of detection, severity classification and initial triage.

## 3. Response
Containment, eradication, evidence preservation and stakeholder notification.

## 4. Reporting
Reporting to CERT-In/SEBI within applicable timelines; internal escalation matrix.

## 5. Recovery
Restoration priorities, RTO/RPO objectives and validation of restored services.

## 6. Post-incident
Root-cause analysis and corrective actions; lessons feed the CCMP and policies.

Disclaimer: This is a generated draft, not legal advice.`,

  access_control: `# Access Control Policy — {company}

## 1. Purpose
To control access to {company}'s information assets (CSCRF Protect — access management).

## 2. Principles
Least privilege, need-to-know, segregation of duties and joiner-mover-leaver controls.

## 3. Authentication
Strong authentication / MFA for privileged and remote access.

## 4. Review
Access rights are reviewed periodically; privileged access is logged and monitored.

Disclaimer: This is a generated draft, not legal advice.`,

  audit_policy: `# Audit Policy — {company}

## 1. Purpose
To govern cyber audits of {company} under SEBI CSCRF.

## 2. Scope & frequency
Cyber audits cover 100% of critical systems and a sample of non-critical systems, conducted by a CERT-In empanelled IS auditing organisation; the auditor is rotated per the framework.

## 3. Process
Audit calendar → planning → fieldwork → reporting (Annexure-B format) → MD/CEO declaration → closure tracking.

## 4. Governance
Findings and exceptions are placed before the IT Committee for REs and the Board.

Disclaimer: This is a generated draft, not legal advice.`,
};

export function sebiRuleTemplate(
  type: SebiPolicyType,
  company: string,
): string {
  return (T[type] ?? T.cyber_resilience_policy).replace(
    /\{company\}/g,
    company,
  );
}
