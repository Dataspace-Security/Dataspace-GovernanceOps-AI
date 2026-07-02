import type { ControlDef } from "./types";

// ── Security Safeguards ──────────────────────────────────────
export const SECURITY_CONTROLS: ControlDef[] = [
  {
    code: "UC-SEC-01",
    category: "Security Safeguards",
    title: "Reasonable Security Safeguards",
    description:
      "The Data Fiduciary protects personal data in its possession or control, including data held by a Processor, by taking reasonable security safeguards to prevent a personal data breach.",
    riskWeight: 5,
    applicabilityRules: { always: true },
    evidence:
      "Information security policy; control implementation records; security test reports",
    owner: "Chief Information Security Officer",
    department: "Information Security",
    frequency: "Quarterly",
    dpdpReference: "s.8(5)",
    penaltyExposure: "Up to ₹250 crore (failure of security safeguards)",
    dependsOn: ["UC-GOV-07"],
    questions: [
      {
        text: "Are reasonable security safeguards implemented to protect personal data?",
        helpText:
          "DPDP s.8(5) requires reasonable security safeguards; carries the highest penalty band.",
        evidenceRequired: true,
      },
      {
        text: "Is there a documented and approved information security policy?",
        evidenceRequired: true,
      },
      {
        text: "Are safeguards applied to personal data held by Processors on the Fiduciary's behalf?",
      },
      {
        text: "Is personal data encrypted at rest where appropriate?",
        evidenceRequired: true,
      },
      {
        text: "Is personal data encrypted in transit (e.g. TLS) across networks?",
        evidenceRequired: true,
      },
      {
        text: "Are backups of personal data taken, secured and tested for restorability?",
      },
      {
        text: "Are vulnerabilities identified and remediated through patching and vulnerability management?",
      },
      {
        text: "Is there protection against malware and unauthorised software?",
      },
      {
        text: "Are security safeguards tested periodically (e.g. VAPT / security reviews)?",
        evidenceRequired: true,
      },
      {
        text: "Is data masking or pseudonymisation used in non-production environments?",
      },
      {
        text: "Are physical security controls in place for facilities holding personal data?",
      },
      {
        text: "Are security safeguards reviewed against evolving threats and the Rules' requirements?",
      },
    ],
  },
  {
    code: "UC-SEC-02",
    category: "Security Safeguards",
    title: "Access Control & Identity",
    description:
      "Access to personal data is restricted on a least-privilege, need-to-know basis with strong authentication, monitoring and timely revocation.",
    riskWeight: 4,
    applicabilityRules: { always: true },
    evidence: "Access control matrix; MFA configuration; access review records",
    owner: "Chief Information Security Officer",
    department: "Information Security",
    frequency: "Quarterly",
    dpdpReference: "s.8(5)",
    penaltyExposure: "Up to ₹250 crore (failure of security safeguards)",
    dependsOn: ["UC-SEC-01"],
    questions: [
      {
        text: "Is access to personal data restricted on a least-privilege, need-to-know basis?",
        evidenceRequired: true,
      },
      {
        text: "Is each user uniquely identified (no shared accounts) for access to personal data?",
      },
      {
        text: "Is multi-factor authentication enforced for access to systems holding personal data?",
        evidenceRequired: true,
      },
      {
        text: "Are access rights reviewed periodically and certified by owners?",
        evidenceRequired: true,
      },
      {
        text: "Is access revoked promptly on role change or termination?",
      },
      {
        text: "Are privileged/administrative accounts subject to additional controls?",
      },
      {
        text: "Is access to personal data logged and monitored for anomalies?",
      },
      {
        text: "Are strong password / credential policies enforced?",
      },
      {
        text: "Is third-party / Processor access to personal data controlled and time-bound?",
      },
      {
        text: "Are segregation-of-duties conflicts identified and mitigated?",
      },
    ],
  },
  {
    code: "UC-SEC-03",
    category: "Security Safeguards",
    title: "Personal Data Breach Detection & Notification",
    description:
      "The organisation can detect personal data breaches and notify the Data Protection Board and each affected Data Principal in the manner and within the timeframes prescribed.",
    riskWeight: 5,
    applicabilityRules: { always: true },
    evidence:
      "Incident response plan; breach register; Board & Data Principal notification templates",
    owner: "Chief Information Security Officer",
    department: "Information Security",
    frequency: "Quarterly",
    dpdpReference: "s.8(6)",
    penaltyExposure: "Up to ₹200 crore (breach notification failure)",
    dependsOn: ["UC-SEC-01"],
    questions: [
      {
        text: "Is there a documented personal data breach response / incident management plan?",
        evidenceRequired: true,
      },
      {
        text: "Can the organisation detect a personal data breach in a timely manner?",
      },
      {
        text: "On a breach, is the Data Protection Board notified in the prescribed form and time?",
        helpText:
          "DPDP s.8(6) requires notification to the Board and to affected Data Principals.",
        evidenceRequired: true,
      },
      {
        text: "On a breach, is each affected Data Principal notified?",
        evidenceRequired: true,
      },
      {
        text: "Does the notification include the prescribed particulars (nature, extent, measures)?",
      },
      {
        text: "Are breaches recorded in a breach register with root-cause analysis?",
        evidenceRequired: true,
      },
      {
        text: "Are roles and responsibilities for breach response clearly assigned?",
      },
      {
        text: "Is the breach response plan tested (e.g. tabletop exercises)?",
      },
      {
        text: "Are containment and recovery steps defined for common breach scenarios?",
      },
      {
        text: "Are Processors contractually required to report breaches to the Fiduciary promptly?",
      },
      {
        text: "Are lessons learned from breaches fed back into security safeguards?",
      },
      {
        text: "Are notification timelines tracked to demonstrate compliance with the Rules?",
      },
    ],
  },
  {
    code: "UC-SEC-04",
    category: "Security Safeguards",
    title: "Logging, Monitoring & Continuity",
    description:
      "Systems processing personal data are logged and monitored, and business continuity / disaster recovery arrangements protect the availability and integrity of personal data.",
    riskWeight: 3,
    applicabilityRules: { always: true },
    evidence:
      "Log retention configuration; monitoring alerts; BCP/DR plan and test results",
    owner: "Chief Information Security Officer",
    department: "Information Security",
    frequency: "Quarterly",
    dpdpReference: "s.8(5)",
    penaltyExposure: "Up to ₹250 crore (failure of security safeguards)",
    dependsOn: ["UC-SEC-01"],
    questions: [
      {
        text: "Are security-relevant events on systems processing personal data logged?",
        evidenceRequired: true,
      },
      {
        text: "Are logs retained for an appropriate period and protected from tampering?",
      },
      {
        text: "Are logs monitored and alerts generated for suspicious activity?",
      },
      {
        text: "Is there a business continuity plan covering personal data systems?",
        evidenceRequired: true,
      },
      {
        text: "Is there a disaster recovery capability with defined RTO/RPO?",
      },
      {
        text: "Are continuity and recovery arrangements tested periodically?",
        evidenceRequired: true,
      },
      {
        text: "Is the integrity of personal data protected against unauthorised alteration?",
      },
      {
        text: "Are monitoring responsibilities assigned and operating during and outside business hours?",
      },
    ],
  },
];
