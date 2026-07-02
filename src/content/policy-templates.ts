// Rule-based policy skeletons (the fallback when AI is off). Grounded in DPDP
// 2023 sections. `{company}` is substituted at generation time.

export type PolicyType =
  | "privacy_policy"
  | "retention"
  | "consent_notice"
  | "employee_notice"
  | "vendor_dpa";

export const POLICY_TITLES: Record<PolicyType, string> = {
  privacy_policy: "Privacy Policy",
  retention: "Data Retention Policy",
  consent_notice: "Consent Notice",
  employee_notice: "Employee Privacy Notice",
  vendor_dpa: "Data Processing Agreement (Vendor)",
};

const T: Record<PolicyType, string> = {
  privacy_policy: `# Privacy Policy — {company}

## 1. Introduction
{company} is committed to protecting personal data in accordance with the Digital Personal Data Protection Act, 2023 (DPDP).

## 2. Personal data we collect
We collect only the personal data necessary for the purposes described in this notice (data minimisation, s.8(3)).

## 3. Purpose & lawful basis
We process personal data on the basis of consent (s.6) or a legitimate use (s.7), for specified purposes notified to you.

## 4. Your rights
You may access (s.11), correct/erase (s.12), nominate (s.14) and raise grievances (s.13).

## 5. Security
We apply reasonable security safeguards (s.8(5)) and will notify you and the Data Protection Board of any personal data breach (s.8(6)).

## 6. Retention
Personal data is retained only as long as necessary and then erased (s.8(7)).

## 7. Grievances
Contact our Data Protection Officer at [contact] to exercise your rights or raise a grievance.

Disclaimer: This is a generated draft, not legal advice.`,

  retention: `# Data Retention Policy — {company}

## 1. Purpose
To define how long {company} retains personal data and when it is erased (DPDP s.8(7)).

## 2. Principles
Personal data is kept only while a specified purpose is served or a legal obligation requires retention.

## 3. Retention schedule
| Data category | Purpose | Retention period |
| --- | --- | --- |
| [category] | [purpose] | [period] |

## 4. Erasure
On expiry, data (including with processors) is securely erased; erasure is logged.

## 5. Review
This schedule is reviewed periodically and on regulatory change.

Disclaimer: This is a generated draft, not legal advice.`,

  consent_notice: `# Consent Notice — {company}

By providing your consent you agree that {company} may process the personal data listed below for the stated purpose(s) (DPDP s.5, s.6).

- Personal data: [items]
- Purpose: [purpose]
- You may withdraw consent at any time, as easily as it was given.
- Contact: [DPO/Consent Manager]

Disclaimer: This is a generated draft, not legal advice.`,

  employee_notice: `# Employee Privacy Notice — {company}

## 1. Scope
This notice explains how {company} processes employee personal data for employment purposes (DPDP s.7(i)).

## 2. Data & purposes
Payroll, benefits, performance and statutory compliance.

## 3. Security & retention
Reasonable safeguards apply; data is retained per the retention schedule.

## 4. Your rights
Access, correction, erasure and grievance redressal apply.

Disclaimer: This is a generated draft, not legal advice.`,

  vendor_dpa: `# Data Processing Agreement — {company} and [Processor]

## 1. Roles
{company} is the Data Fiduciary; [Processor] is the Data Processor (DPDP s.8(2)).

## 2. Processor obligations
- Process only on documented instructions and for the notified purpose.
- Apply reasonable security safeguards (s.8(5)).
- Assist with Data Principal rights requests.
- Notify {company} of any personal data breach without undue delay.
- Erase or return personal data on termination.

## 3. Sub-processing
Permitted only with prior authorisation and equivalent obligations.

Disclaimer: This is a generated draft, not legal advice.`,
};

export function ruleTemplate(type: PolicyType, company: string): string {
  return (T[type] ?? T.privacy_policy).replace(/\{company\}/g, company);
}
